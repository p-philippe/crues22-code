#!/usr/bin/env python3
"""
Secteurs PPR de la carte 3D (public/relief/sim/PPRI_*.json) pour les PPR publiés
sur Géo-IDE au standard COVADIS (submersion marine et débordement
de cours d'eau) : Perros-Guirec ; Erquy et Pléneuf-Val-André.

Même format que les 9 secteurs PPRi existants (lu par public/relief/app.js,
fonction build) :
  - grille équirectangulaire (lon/lat), lignes du sud au nord ;
  - z : relief RGE ALTI (IGN, service d'altimétrie de la Géoplateforme), en cm
    au-dessus de zb ; mer = « pas de donnée » du RGE ALTI reliée au bord ;
  - a : classes d'aléa du PPR (1 faible, 2 moyen, 3 fort, 4 très fort ; 254 mer),
    codées par plages ;
  - f/hand : montée des cours d'eau depuis leur lit (pas 0,04 m) ; f = montée
    à partir de laquelle la cellule est reliée au lit, hand = hauteur au-dessus
    du lit ; 0 = lit, 254 = mer, 255 = jamais ;
  - f2/hand2 : niveau de la mer en m NGF (pas 0,05 m) ; f2 = niveau à partir
    duquel la cellule est reliée à la mer, hand2 = altitude ;
  - dref/lref : couple montée / niveau de la mer qui reproduit au mieux
    l'enveloppe du PPR (recouvrement iou, part de l'enveloppe atteinte cov) ;
  - bâtiments, routes, cours d'eau : BD TOPO (IGN) ; communes : Admin Express ;
  - établissements sensibles : relevé du connecteur Crues 22
    (data/enjeux.json), coordonnées publiques (Annuaire de l'éducation, FINESS).

Usage : python3 scripts/relief-ppr.py CHEMIN/enjeux.json [CODE…]
Dépendances : numpy, Pillow. Les réponses des services sont gardées dans
.cache/relief-ppr/ (hors dépôt) pour relancer sans tout relire.
"""
import base64
import gzip
import hashlib
import heapq
import json
import math
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from html import unescape

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "relief", "sim")
CACHE = os.path.join(ROOT, ".cache", "relief-ppr")
GEO_IDE = "https://ogc.geo-ide.developpement-durable.gouv.fr/wxs"
CSW = "https://geobretagne.fr/geonetwork/srv/fre/csw"
WFS_IGN = "https://data.geopf.fr/wfs/ows"
ALTI = "https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json"
M_LAT = 111200.0  # m par degré de latitude, comme les secteurs existants

SECTEURS = {
    "PPRI_PERROS": {
        "gaspar": "20230153",
        "nom": "PPRi-sm de Perros-Guirec",
        "court": "PPR Perros-Guirec",
        "cell": 15,
    },
    "PPRI_ERQUY": {
        "gaspar": "20250004",
        "nom": "PPRi-sm d’Erquy et Pléneuf-Val-André",
        "court": "PPR Erquy–Pléneuf",
        "cell": 35,
    },
}

# Standard COVADIS PPR v1.0, <NiveauAleaStandardType> → classes de la carte 3D.
NIV_COVADIS = {"01": 1, "02": 2, "03": 2, "04": 3, "05": 3, "06": 4, "07": 4}
STEP, STEP2 = 0.04, 0.05
MARGE_M = 400


# ───────────────────────────────────────────── outils

def log(*a):
    print(*a, file=sys.stderr, flush=True)


def get(url, body=None, timeout=180, tries=4):
    """GET/POST avec cache disque et nouvelles tentatives."""
    os.makedirs(CACHE, exist_ok=True)
    key = hashlib.sha1((url + (body.decode() if body else "")).encode()).hexdigest()
    path = os.path.join(CACHE, key + ".gz")
    if os.path.exists(path):
        with gzip.open(path, "rb") as f:
            return f.read()
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=body, headers={"User-Agent": "crues22-relief", **({"Content-Type": "application/json"} if body else {})})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                data = r.read()
            with gzip.open(path, "wb") as f:
                f.write(data)
            return data
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(2 * (i + 1))
    raise RuntimeError(f"{url[:120]} : {last}")


def l93_to_wgs(X, Y):
    """Lambert-93 → longitude, latitude (RGF93 ≈ WGS84), formules de l'IGN."""
    n, c, xs, ys, e = 0.7256077650, 11754255.426, 700000.0, 12655612.050, 0.08181919106
    dx, dy = X - xs, Y - ys
    R = np.hypot(dx, dy)
    g = np.arctan(dx / -dy)
    lon = math.radians(3) + g / n
    L = -1 / n * np.log(np.abs(R / c))
    phi = 2 * np.arctan(np.exp(L)) - math.pi / 2
    for _ in range(12):
        s = np.sin(phi)
        phi = 2 * np.arctan(((1 + e * s) / (1 - e * s)) ** (e / 2) * np.exp(L)) - math.pi / 2
    return np.degrees(lon), np.degrees(phi)


def cross2(a, b):
    """Produit vectoriel 2D (numpy 2 ne l'accepte plus pour des vecteurs à 2 composantes)."""
    a, b = np.asarray(a), np.asarray(b)
    return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]


def dp(points, tol):
    """Douglas-Peucker."""
    if len(points) < 3:
        return points
    pts = np.asarray(points, float)
    keep = np.zeros(len(pts), bool)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        if b <= a + 1:
            continue
        p, q = pts[a], pts[b]
        seg = pts[a + 1 : b]
        d = q - p
        L = np.hypot(*d)
        dist = np.abs(cross2(d, seg - p)) / L if L else np.hypot(*(seg - p).T)
        i = int(np.argmax(dist))
        if dist[i] > tol:
            keep[a + 1 + i] = True
            stack += [(a, a + 1 + i), (a + 1 + i, b)]
    return pts[keep].tolist()


def r1(v):
    return round(float(v), 1)


# ───────────────────────────────────────────── zones du PPR (Géo-IDE)

def couches(gaspar):
    q = urllib.parse.quote(f"AnyText LIKE '%pprn_22ddtm{gaspar}%'")
    xml = get(f"{CSW}?SERVICE=CSW&VERSION=2.0.2&REQUEST=GetRecords&typeNames=csw:Record&resultType=results"
              f"&elementSetName=full&maxRecords=50&constraintLanguage=CQL_TEXT&constraint_language_version=1.1.0&constraint={q}").decode()
    out = {}
    for nom, url in re.findall(r'<dc:URI\b(?=[^>]*protocol="OGC:WFS")[^>]*name="(pprn_22ddtm\d+_zone\w+_S)"[^>]*>([^<]*)</dc:URI>', xml):
        url = unescape(url).strip()
        if url.startswith(GEO_IDE):
            out[nom] = url
    if not any("aleareference" in n for n in out):
        raise RuntimeError(f"PPR {gaspar} : aucune couche d'aléa dans le catalogue")
    return out


def zones_alea(gaspar):
    """[(classe, typealea, [anneaux L93])] ; un code d'aléa hors standard fait échouer."""
    zones = []
    for nom, url in couches(gaspar).items():
        if "aleareference" not in nom:
            continue
        xml = get(f"{url}&SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME={nom}").decode()
        if "<wfs:FeatureCollection" not in xml:
            raise RuntimeError(f"{nom} : réponse inattendue")
        for m in re.findall(r"<gml:featureMember>(.*?)</gml:featureMember>", xml, re.S):
            if not re.search(r'srsName="[^"]*2154', m):
                raise RuntimeError(f"{nom} : projection inattendue")
            niv = re.search(r"<ms:niveaualea>([^<]*)<", m).group(1).strip()
            if niv not in NIV_COVADIS:
                raise RuntimeError(f"{nom} : niveau d'aléa « {niv} » hors standard COVADIS")
            typ = re.search(r"<ms:typealea>([^<]*)<", m).group(1).strip()
            for poly in re.findall(r"<gml:Polygon\b[^>]*>(.*?)</gml:Polygon>", m, re.S):
                rings = []
                for s in re.findall(r"<gml:posList[^>]*>([^<]*)<", poly):
                    v = np.array(s.split(), float).reshape(-1, 2)
                    rings.append(v)
                if rings:
                    zones.append((NIV_COVADIS[niv], typ, rings))
    if not zones:
        raise RuntimeError(f"PPR {gaspar} : aucune zone d'aléa")
    return zones


# ───────────────────────────────────────────── grille

class Grille:
    def __init__(self, lon0, lat0, cell, nx, ny):
        self.lon0, self.lat0, self.cell, self.nx, self.ny = lon0, lat0, cell, nx, ny
        self.mx = M_LAT * math.cos(math.radians(lat0))

    def xy(self, lon, lat):
        return (np.asarray(lon) - self.lon0) * self.mx / self.cell, (np.asarray(lat) - self.lat0) * M_LAT / self.cell

    def lonlat(self, x, y):
        return self.lon0 + np.asarray(x) * self.cell / self.mx, self.lat0 + np.asarray(y) * self.cell / M_LAT

    def bbox(self):
        lon1, lat1 = self.lonlat(self.nx - 1, self.ny - 1)
        return self.lon0, self.lat0, float(lon1), float(lat1)


def grille_pour(zones, cell):
    pts = np.vstack([r for _, _, rings in zones for r in rings])
    lon, lat = l93_to_wgs(pts[:, 0], pts[:, 1])
    latc = (lat.min() + lat.max()) / 2
    mx = M_LAT * math.cos(math.radians(latc))
    lon0 = lon.min() - MARGE_M / mx
    lat0 = lat.min() - MARGE_M / M_LAT
    nx = int(math.ceil(((lon.max() - lon.min()) * mx + 2 * MARGE_M) / cell)) + 1
    ny = int(math.ceil(((lat.max() - lat.min()) * M_LAT + 2 * MARGE_M) / cell)) + 1
    g = Grille(float(lon0), float(lat0), cell, nx, ny)
    g.mx = mx
    return g


def raster(g, shapes, width=0):
    """shapes : [(valeur, [anneaux en coordonnées de grille])] → tableau ny×nx (ligne j = sud→nord)."""
    img = Image.new("I", (g.nx, g.ny), 0)
    d = ImageDraw.Draw(img)
    for val, rings in shapes:
        ext = [tuple(p) for p in rings[0]]
        if len(ext) >= 3:
            d.polygon(ext, fill=int(val))
        for hole in rings[1:]:
            if len(hole) >= 3:
                d.polygon([tuple(p) for p in hole], fill=0)
    return np.array(img, dtype=np.int32)


# ───────────────────────────────────────────── relief (RGE ALTI)

def relief(g):
    xs, ys = np.meshgrid(np.arange(g.nx), np.arange(g.ny))
    lon, lat = g.lonlat(xs.ravel(), ys.ravel())
    n = lon.size
    lots = [(i, min(n, i + 5000)) for i in range(0, n, 5000)]

    def lot(ab):
        a, b = ab
        body = json.dumps({
            "lon": "|".join(f"{v:.6f}" for v in lon[a:b]),
            "lat": "|".join(f"{v:.6f}" for v in lat[a:b]),
            "resource": "ign_rge_alti_wld", "zonly": "true", "delimiter": "|",
        }).encode()
        return a, json.loads(get(ALTI, body))["elevations"]

    z = np.empty(n)
    with ThreadPoolExecutor(4) as ex:
        for k, (a, vals) in enumerate(ex.map(lot, lots)):
            z[a : a + len(vals)] = vals
            if k % 10 == 0:
                log(f"  relief {k + 1}/{len(lots)}")
    z = z.reshape(g.ny, g.nx)
    # « Pas de donnée » = −99999 ; près de la côte, le service interpole entre
    # −99999 et l'altitude voisine (valeurs de −20 à −990 m) : sous −15 m NGF,
    # rien n'est terrestre en Côtes-d'Armor (l'estran descend vers −6 m).
    nodata = z < -15
    # Mer : « pas de donnée » reliée au bord de la grille.
    sea = np.zeros_like(nodata)
    stack = [(j, i) for j in range(g.ny) for i in (0, g.nx - 1) if nodata[j, i]] + [(j, i) for i in range(g.nx) for j in (0, g.ny - 1) if nodata[j, i]]
    while stack:
        j, i = stack.pop()
        if sea[j, i] or not nodata[j, i]:
            continue
        sea[j, i] = True
        for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            jj, ii = j + dj, i + di
            if 0 <= jj < g.ny and 0 <= ii < g.nx and nodata[jj, ii] and not sea[jj, ii]:
                stack.append((jj, ii))
    # Trous intérieurs : moyenne des voisins connus.
    hole = nodata & ~sea
    for _ in range(50):
        if not hole.any():
            break
        zz = np.where(nodata, np.nan, z)
        pad = np.pad(zz, 1, constant_values=np.nan)
        nb = np.stack([pad[1 + dj : 1 + dj + g.ny, 1 + di : 1 + di + g.nx] for dj in (-1, 0, 1) for di in (-1, 0, 1)])
        fill = np.nanmean(nb, axis=0)
        ok = hole & ~np.isnan(fill)
        z[ok] = fill[ok]
        nodata[ok] = False
        hole = nodata & ~sea
    land = z[~sea]
    z[sea] = min(0.0, float(land.min())) - 0.2
    return z, sea


# ───────────────────────────────────────────── BD TOPO, Admin Express

def wfs(typename, g, props=None):
    lon0, lat0, lon1, lat1 = g.bbox()
    feats, start = [], 0
    while True:
        q = {
            "SERVICE": "WFS", "VERSION": "2.0.0", "REQUEST": "GetFeature", "TYPENAMES": typename,
            "OUTPUTFORMAT": "application/json", "SRSNAME": "EPSG:4326", "COUNT": "5000", "STARTINDEX": str(start),
            "BBOX": f"{lat0},{lon0},{lat1},{lon1},urn:ogc:def:crs:EPSG::4326",
        }
        if props:
            q["PROPERTYNAME"] = props
        d = json.loads(get(WFS_IGN + "?" + urllib.parse.urlencode(q)))
        f = d.get("features") or []
        feats += f
        if len(f) < 5000:
            break
        start += 5000
    log(f"  {typename} : {len(feats)}")
    return feats


def lignes(geom):
    if not geom:
        return []
    c = geom["coordinates"]
    return [c] if geom["type"] == "LineString" else c if geom["type"] == "MultiLineString" else []


def polys(geom):
    if not geom:
        return []
    c = geom["coordinates"]
    return [c] if geom["type"] == "Polygon" else c if geom["type"] == "MultiPolygon" else []


def to_grid(g, coords):
    a = np.asarray([p[:2] for p in coords], float)
    x, y = g.xy(a[:, 0], a[:, 1])
    return np.c_[x, y]


def rect_min(pts):
    """Rectangle d'aire minimale (enveloppe convexe, calipers) → centre, largeur, profondeur, angle."""
    p = np.unique(np.round(pts, 4), axis=0)
    if len(p) < 3:
        c = p.mean(0)
        return c, 0.5, 0.5, 0.0
    p = p[np.lexsort((p[:, 1], p[:, 0]))]

    def half(seq):
        h = []
        for q in seq:
            while len(h) >= 2 and cross2(h[-1] - h[-2], q - h[-2]) <= 0:
                h.pop()
            h.append(q)
        return h

    hull = np.array(half(p)[:-1] + half(p[::-1])[:-1])
    best = None
    for i in range(len(hull)):
        e = hull[(i + 1) % len(hull)] - hull[i]
        L = np.hypot(*e)
        if L == 0:
            continue
        u = e / L
        v = np.array([-u[1], u[0]])
        a, b = hull @ u, hull @ v
        area = (a.max() - a.min()) * (b.max() - b.min())
        if best is None or area < best[0]:
            ca, cb = (a.max() + a.min()) / 2, (b.max() + b.min()) / 2
            best = (area, ca * u + cb * v, a.max() - a.min(), b.max() - b.min(), math.atan2(u[1], u[0]))
    _, c, w, d, ang = best
    return c, w, d, ang


# ───────────────────────────────────────────── modèles d'eau

N8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def remplissage(z, sources, base, bloque):
    """Coût minimax : plus petite montée (z − base de la source) le long d'un chemin depuis les sources."""
    ny, nx = z.shape
    cout = np.full(z.shape, np.inf)
    b = np.full(z.shape, np.nan)
    h = []
    for j, i in zip(*np.nonzero(sources)):
        cout[j, i] = 0.0
        b[j, i] = base[j, i]
        h.append((0.0, int(j), int(i)))
    heapq.heapify(h)
    while h:
        c, j, i = heapq.heappop(h)
        if c > cout[j, i]:
            continue
        for dj, di in N8:
            jj, ii = j + dj, i + di
            if 0 <= jj < ny and 0 <= ii < nx and not bloque[jj, ii]:
                nc = max(c, z[jj, ii] - b[j, i])
                if nc < cout[jj, ii]:
                    cout[jj, ii] = nc
                    b[jj, ii] = b[j, i]
                    heapq.heappush(h, (nc, jj, ii))
    return cout, b


def hauteur_sur_drain(z, lit, sea):
    """
    HAND : hauteur de chaque cellule au-dessus du lit vers lequel elle s'écoule.
    Comblement des cuvettes par inondation prioritaire depuis la mer et les bords
    (Barnes et al., 2014) : chaque cellule s'écoule vers celle qui l'a atteinte.
    Puis seuil de connexion : plus petite montée D qui relie la cellule au lit
    par des cellules dont la HAND ne dépasse pas D. Retourne (hand, seuil).
    """
    ny, nx = z.shape
    vu = np.zeros(z.shape, bool)
    aval = np.full(z.shape, -1, np.int64)
    ordre = []
    h = []
    for j in range(ny):
        for i in range(nx):
            if sea[j, i] or j in (0, ny - 1) or i in (0, nx - 1):
                vu[j, i] = True
                ordre.append(j * nx + i)
                heapq.heappush(h, (float(z[j, i]), j, i))
    while h:
        c, j, i = heapq.heappop(h)
        for dj, di in N8:
            jj, ii = j + dj, i + di
            if 0 <= jj < ny and 0 <= ii < nx and not vu[jj, ii]:
                vu[jj, ii] = True
                aval[jj, ii] = j * nx + i
                ordre.append(jj * nx + ii)
                heapq.heappush(h, (max(float(z[jj, ii]), c + 1e-4), jj, ii))
    base = np.full(ny * nx, np.nan)
    zf, litf, aval_f = z.ravel(), lit.ravel(), aval.ravel()
    for k in ordre:
        if litf[k]:
            base[k] = zf[k]
        elif aval_f[k] >= 0:
            base[k] = base[aval_f[k]]
    hand = (zf - base).reshape(ny, nx)
    hand = np.where(np.isnan(hand), np.inf, np.maximum(hand, 0))
    # Seuil de connexion au lit.
    seuil = np.full(z.shape, np.inf)
    h = []
    for j, i in zip(*np.nonzero(lit)):
        seuil[j, i] = 0.0
        h.append((0.0, int(j), int(i)))
    heapq.heapify(h)
    while h:
        c, j, i = heapq.heappop(h)
        if c > seuil[j, i]:
            continue
        for dj, di in N8:
            jj, ii = j + dj, i + di
            if 0 <= jj < ny and 0 <= ii < nx and not sea[jj, ii] and np.isfinite(hand[jj, ii]):
                nc = max(c, hand[jj, ii])
                if nc < seuil[jj, ii]:
                    seuil[jj, ii] = nc
                    heapq.heappush(h, (nc, jj, ii))
    return hand, seuil


def contours(mask):
    """Contours (carrés marchants) d'un masque booléen → anneaux en coordonnées de grille."""
    m = np.pad(mask.astype(np.uint8), 1)
    ny, nx = m.shape
    # Arêtes entre cellules pleines et vides, orientées (le plein à gauche).
    edges = []
    for j in range(1, ny - 1):
        row, up, dn = m[j], m[j + 1], m[j - 1]
        for i in range(1, nx - 1):
            if not row[i]:
                continue
            x, y = i - 1, j - 1
            if not dn[i]:
                edges.append(((x - 0.5, y - 0.5), (x + 0.5, y - 0.5)))
            if not row[i + 1]:
                edges.append(((x + 0.5, y - 0.5), (x + 0.5, y + 0.5)))
            if not up[i]:
                edges.append(((x + 0.5, y + 0.5), (x - 0.5, y + 0.5)))
            if not row[i - 1]:
                edges.append(((x - 0.5, y + 0.5), (x - 0.5, y - 0.5)))
    nxt = {}
    for a, b in edges:
        nxt.setdefault(a, []).append(b)
    rings = []
    while nxt:
        start = next(iter(nxt))
        ring = [start]
        cur = start
        while True:
            lst = nxt.get(cur)
            if not lst:
                break
            b = lst.pop()
            if not lst:
                del nxt[cur]
            if b == start:
                break
            ring.append(b)
            cur = b
        if len(ring) >= 4:
            rings.append(ring)
    return rings


def b64(a):
    return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()


def rle(a):
    out, flat = [], a.ravel()
    i = 0
    while i < flat.size:
        v = flat[i]
        j = i
        while j < flat.size and flat[j] == v:
            j += 1
        out += [int(v), j - i]
        i = j
    return out


# ───────────────────────────────────────────── établissements

ENJ_DETAIL = {
    "en_zone_inondable": "zone",
    "a_proximite": "proximité",
}


def contact(e):
    try:
        if e["id"].startswith("uai:"):
            uai = e["id"][4:]
            q = urllib.parse.urlencode({"where": f"identifiant_de_l_etablissement='{uai}'", "limit": "1"})
            r = json.loads(get("https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-annuaire-education/records?" + q))["results"]
            if r:
                x = r[0]
                adr = ", ".join(v for v in [x.get("adresse_1"), " ".join(v for v in [x.get("code_postal"), x.get("nom_commune")] if v)] if v)
                return {"a": adr, "t": x.get("telephone"), "m": x.get("mail"), "w": x.get("web"), "id": f"UAI {uai}"}
        return {"id": e["id"].replace("finess:", "FINESS ").replace("aiot:", "AIOT ")}
    except Exception:  # noqa: BLE001
        return {"id": e["id"]}


# ───────────────────────────────────────────── secteur

def construire(code, cfg, enjeux):
    log(f"{code} : zones")
    zones = zones_alea(cfg["gaspar"])
    g = grille_pour(zones, cfg["cell"])
    log(f"  grille {g.nx}×{g.ny}, maille {g.cell} m")
    to_g = lambda ring: np.c_[g.xy(*l93_to_wgs(ring[:, 0], ring[:, 1]))]
    classe = np.zeros((g.ny, g.nx), np.int32)
    for c in (1, 2, 3, 4):
        m = raster(g, [(1, [to_g(r) for r in rings]) for cc, _, rings in zones if cc == c])
        classe[m > 0] = c
    riv_zone = raster(g, [(1, [to_g(r) for r in rings]) for _, t, rings in zones if t == "112"]) > 0
    mer_zone = raster(g, [(1, [to_g(r) for r in rings]) for _, t, rings in zones if t != "112"]) > 0

    log("  relief")
    z, sea = relief(g)
    classe[sea] = 254
    env = (classe >= 1) & (classe <= 4)
    zb = math.floor(float(z.min())) - 1
    zc = np.clip(np.round((z - zb) * 100), 0, 65535).astype("<u2")

    log("  BD TOPO")
    # Estran (BD TOPO) : découvert à marée basse, il a une altitude dans le RGE
    # ALTI mais appartient à la mer, que le PPR ne zone pas.
    estran = raster(g, [(1, [to_grid(g, r) for r in poly]) for f in wfs("BDTOPO_V3:zone_d_estran", g) for poly in polys(f["geometry"])]) > 0
    estran &= ~env
    sea |= estran
    classe[estran] = 254
    z[estran] = np.minimum(z[estran], float(z[~sea].min()) if (~sea).any() else 0.0)
    zb = math.floor(float(z.min())) - 1
    zc = np.clip(np.round((z - zb) * 100), 0, 65535).astype("<u2")
    hydro = wfs("BDTOPO_V3:troncon_hydrographique", g)
    routes = wfs("BDTOPO_V3:troncon_de_route", g)
    bats = wfs("BDTOPO_V3:batiment", g)
    comms = wfs("ADMINEXPRESS-COG.LATEST:commune", g)

    # Cours d'eau : tracés, noms dans les zones de débordement, cellules du lit.
    lit = np.zeros((g.ny, g.nx), bool)
    rivers, noms = [], {}
    img = Image.new("1", (g.nx, g.ny), 0)
    dr = ImageDraw.Draw(img)
    for f in hydro:
        p = f["properties"]
        if p.get("etat_de_l_objet") not in (None, "En service") or p.get("position_par_rapport_au_sol") not in (None, "0", 0):
            continue
        nom = p.get("cpx_toponyme_de_cours_d_eau") or p.get("nom_c_eau") or ""
        for line in lignes(f["geometry"]):
            pts = to_grid(g, line)
            dr.line([tuple(q) for q in pts], fill=1)
            ij = np.round(pts).astype(int)
            ok = (ij[:, 0] >= 0) & (ij[:, 0] < g.nx) & (ij[:, 1] >= 0) & (ij[:, 1] < g.ny)
            dans = ok.any() and riv_zone[ij[ok, 1], ij[ok, 0]].any()
            if dans and nom:
                noms[nom] = noms.get(nom, 0) + 1
            rivers.append({"a": 1 if (dans and nom) else 0, "p": [[r1(x), r1(y)] for x, y in dp(pts.tolist(), 0.6)]})
    lit = (np.array(img, bool)) & ~sea

    log("  montée des cours d'eau")
    if lit.any():
        hand, cout = hauteur_sur_drain(z, lit, sea)
    else:
        hand = cout = np.full(z.shape, np.inf)
    # 0 est réservé au lit : une cellule hors lit reliée sans montée vaut 1.
    F = np.where(cout <= 250 * STEP, np.clip(np.ceil(cout / STEP - 1e-9), 1, 250), 255).astype(np.uint8)
    H = np.where(np.isfinite(hand), np.clip(np.round(hand / STEP), 0, 250), 255).astype(np.uint8)
    F[lit] = 0
    H[lit] = 0
    F[sea] = 254
    H[sea] = 255

    log("  niveau de la mer")
    cout2, _ = remplissage(z, sea, np.zeros_like(z), np.zeros_like(sea))
    lvl2 = np.where(sea, -np.inf, cout2)
    F2 = np.where(lvl2 <= 250 * STEP2, np.clip(np.ceil(np.maximum(lvl2, 0) / STEP2 - 1e-9), 0, 250), 255).astype(np.uint8)
    H2 = np.clip(np.round(np.maximum(z, 0) / STEP2), 0, 255).astype(np.uint8)
    F2[sea] = 254
    H2[sea] = 0

    log("  calage")
    fr_ = np.where(F <= 250, F * STEP, np.inf)
    fr_[F == 0] = 0
    fs_ = np.where(F2 <= 250, F2 * STEP2, np.inf)
    land = ~sea

    def iou_cov(wet, ref):
        inter = (wet & ref).sum()
        union = (wet | ref).sum()
        n = ref.sum()
        return (inter / union if union else 0.0), (inter / n if n else 0.0)

    # Deux sources, deux calages : la mer sur les zones de submersion (117), la
    # montée des cours d'eau sur les zones de débordement (112) et leurs abords
    # (500 m), le reste du secteur n'étant pas zoné pour ce phénomène.
    # Niveau de la mer borné aux valeurs plausibles (pleines mers extrêmes de la
    # côte nord bretonne, vagues comprises, sous 7,5 m NGF).
    mer_ref = mer_zone & land
    L, best_l = 6.0, -1.0
    for Lc in np.arange(4, 7.5 + 1e-9, STEP2):
        v, _ = iou_cov((fs_ <= Lc) & land, mer_ref)
        if v > best_l:
            L, best_l = round(float(Lc), 2), v
    D = 0.0
    if riv_zone.any():
        r = int(math.ceil(500 / g.cell))
        img = Image.fromarray((riv_zone * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * min(r, 24) + 1))
        abords = (np.array(img) > 0) & land & (F != 0)
        riv_ref = riv_zone & land & (F != 0)
        best_d = -1.0
        for Dc in np.arange(0, 6 + 1e-9, STEP):
            v, _ = iou_cov((fr_ <= Dc) & abords, riv_ref)
            if v > best_d:
                D, best_d = round(float(Dc), 2), v
    wet = ((fr_ <= D) | (fs_ <= L)) & land & (F != 0)
    iou, cov = iou_cov(wet, env & (F != 0))
    dref, lref = D, L
    log(f"  calage : montée {dref} m, mer {lref} m NGF, iou {iou:.2f}, cov {cov:.2f}")

    # Bâtiments.
    B = []
    stats_bat = [0] * 5
    stats_res = [0] * 5
    for f in bats:
        p = f["properties"]
        if p.get("etat_de_l_objet") not in (None, "En service"):
            continue
        for poly in polys(f["geometry"]):
            pts = to_grid(g, poly[0])
            c, w, d, ang = rect_min(pts)
            i, j = int(round(c[0])), int(round(c[1]))
            if not (0 <= i < g.nx and 0 <= j < g.ny):
                continue
            k = int(classe[j, i]) if classe[j, i] <= 4 else 0
            res = 1 if (p.get("usage_1") == "Résidentiel" or (p.get("nombre_de_logements") or 0) > 0) else 0
            hgt = p.get("hauteur") or 3
            B.append([r1(c[0]), r1(c[1]), round(float(w), 2), round(float(d), 2), round(float(ang), 2), round(float(hgt), 1), res, int(F[j, i]), int(F2[j, i]), k])
            # Classes 1 à 4 du PPR ; la 5e case est la zone d'expansion (absente ici).
            if k:
                stats_bat[k - 1] += 1
                stats_res[k - 1] += res
            break

    # Routes.
    roads = []
    routes_m = [0.0] * 5
    for f in routes:
        p = f["properties"]
        imp = str(p.get("importance") or "")
        if imp not in ("1", "2", "3", "4", "5") or p.get("etat_de_l_objet") not in (None, "En service") or str(p.get("position_par_rapport_au_sol")) not in ("0", "None"):
            continue
        for line in lignes(f["geometry"]):
            pts = to_grid(g, line)
            for a, b in zip(pts[:-1], pts[1:]):
                L = float(np.hypot(*(b - a)))
                n = max(1, int(round(L)))
                for s in range(n):
                    q = a + (b - a) * (s + 0.5) / n
                    i, j = int(round(q[0])), int(round(q[1]))
                    if 0 <= i < g.nx and 0 <= j < g.ny:
                        k = classe[j, i]
                        if 1 <= k <= 4:
                            routes_m[k - 1] += L / n * g.cell
            roads.append({"i": int(imp), "p": [[r1(x), r1(y)] for x, y in dp(pts.tolist(), 0.6)]})

    # Communes : surface en zone d'aléa.
    communes = []
    for f in comms:
        p = f["properties"]
        m = raster(g, [(1, [to_grid(g, r) for r in poly]) for poly in polys(f["geometry"])]) > 0
        ha = float((m & env).sum()) * g.cell * g.cell / 1e4
        if ha > 0.05:
            communes.append({"nom": p.get("nom_officiel") or p.get("nom"), "insee": p.get("code_insee"), "ha": round(ha, 1)})
    communes.sort(key=lambda c: -c["ha"])

    # Établissements sensibles.
    lon0, lat0, lon1, lat1 = g.bbox()
    E, autres = [], 0
    for e in enjeux:
        if not (lon0 <= e["lon"] <= lon1 and lat0 <= e["lat"] <= lat1):
            continue
        st = e["exposition"]["statut"]
        if st not in ("en_zone_inondable", "a_proximite"):
            autres += 1
            continue
        x, y = g.xy(e["lon"], e["lat"])
        i, j = int(round(float(x))), int(round(float(y)))
        k = int(classe[j, i]) if 0 <= i < g.nx and 0 <= j < g.ny and classe[j, i] <= 4 else 0
        ex = e["exposition"]
        if st == "en_zone_inondable":
            z_ = (ex.get("ppri_alea") or ex.get("ppri_zone_reglementaire") or ex.get("azi") or [{}])[0]
            detail = (f"aléa {z_.get('alea')}" if z_.get("alea") else f"zone {z_.get('zone')}" if z_.get("zone") else None)
        else:
            detail = f"à {ex.get('distance_min_m')} m d’une zone d’aléa" if ex.get("distance_min_m") is not None else None
        E.append([r1(x), r1(y), e["categorie"], e["nom"], e.get("type") or "", st, detail, e.get("capacite_hebergement"), e.get("commune"), contact(e), k, e["id"]])

    # Contour de l'enveloppe.
    rings = [dp(r, 1.2) for r in contours(env)]
    rings = [[[r1(x), r1(y)] for x, y in r] for r in rings if len(r) >= 4]

    ha = [round(float((classe == c).sum()) * g.cell * g.cell / 1e4, 1) for c in (1, 2, 3, 4)] + [0.0]
    cours = sorted(noms, key=lambda n: -noms[n])
    riv = [re.sub(r"^(Le |La |L'|Les )", lambda m: m.group(1).lower(), n) for n in cours]
    J = {
        "kind": "ppri", "code": code, "nom": cfg["nom"], "phen": "submersion",
        "cours": "Littoral" + ("" if not cours else f" et {cours[0]}" if len(cours) == 1 else f", {cours[0]} et {cours[1]}"),
        "src": "Géo-IDE (standard COVADIS)",
        "cell": g.cell, "nx": g.nx, "ny": g.ny, "zb": zb, "z": b64(zc), "a": rle(classe.astype(np.int32)),
        "zoneR": rings, "aziR": [], "rivers": rivers, "roads": roads, "B": B, "E": E, "autres": autres,
        "communes": communes, "stations": [], "f": b64(F), "hand": b64(H), "step": STEP, "sim": "mixte",
        "dref": dref, "lref": lref, "f2": b64(F2), "hand2": b64(H2), "step2": STEP2,
        "iou": round(float(iou), 2), "cov": round(float(cov), 2), "zphe": lref, "riv": riv, "simst": [],
        "geo": [g.lon0, g.lat0, g.mx, M_LAT],
        "stats": {"ha": ha, "bat": stats_bat, "res": stats_res, "routes_m": [round(v) for v in routes_m], "bat_total": len(B)},
    }
    # Entrée de la liste PPRI de app.js : contours en lon/lat.
    rr = []
    for r in rings:
        lo, la = g.lonlat(np.array([p[0] for p in r]), np.array([p[1] for p in r]))
        rr.append([[round(float(a), 4), round(float(b), 4)] for a, b in zip(lo, la)])
    jj, ii = np.nonzero(env)
    clon, clat = g.lonlat(ii.mean(), jj.mean())
    entree = {
        "code": code, "nom": cfg["nom"], "court": cfg["court"], "phen": "submersion", "cours": J["cours"],
        "lon": round(float(clon), 5), "lat": round(float(clat), 5), "ha": round(sum(ha), 1),
        "bat": sum(stats_bat[:4]), "communes": [c["nom"] for c in communes], "r": rr,
    }
    return J, entree


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    enjeux = json.load(open(sys.argv[1]))["etablissements"]
    codes = sys.argv[2:] or list(SECTEURS)
    entrees = []
    for code in codes:
        J, entree = construire(code, SECTEURS[code], enjeux)
        with open(os.path.join(OUT, code + ".json"), "w") as f:
            json.dump(J, f, ensure_ascii=False, separators=(",", ":"))
        entrees.append(entree)
        log(f"{code} : {len(J['B'])} bâtiments, {len(J['E'])} établissements, {entree['ha']} ha")
    print(json.dumps(entrees, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main()
