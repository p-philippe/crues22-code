#!/usr/bin/env python3
"""
Zones d'aléa des 11 PPR inondation des Côtes-d'Armor pour la carte du site
(couche « Zones PPR ») : public/ppr/zones.json, GeoJSON en lon/lat.

  - 9 PPRi publiés sur GéoBretagne (service WFS de GéoBretagne,
    N_ZONE_ALEA_PPRN_*_S_022, niveau NIVALEA : Fai, M, F, TF, EXP) ;
  - les PPR publiés sur Géo-IDE au standard COVADIS (repérés dans le catalogue
    GéoBretagne, comme dans le connecteur Crues 22) : Perros-Guirec ; Erquy et
    Pléneuf-Val-André.

Une entité par PPR, niveau et phénomène (MultiPolygon), contours simplifiés
(≈ 4 m). Un niveau hors des listes connues fait échouer le relevé.

Usage : python3 scripts/ppr-zones.py
"""
import importlib.util
import json
import os
import re
import sys
import urllib.parse
from datetime import date

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("relief_ppr", os.path.join(HERE, "relief-ppr.py"))
R = importlib.util.module_from_spec(spec)
spec.loader.exec_module(R)

OUT = os.path.join(os.path.dirname(HERE), "public", "ppr", "zones.json")
GB = "https://geobretagne.fr/geoserver/ddtm22/wfs"
NIV_GB = {"Fai": 1, "M": 2, "F": 3, "TF": 4, "EXP": 5}
NOMS = {
    "20000002": "PPRi de Guingamp", "20010002": "PPRi de Pontrieux", "20010003": "PPRi de Gouarec",
    "20010004": "PPRi de Jugon-les-Lacs", "20010005": "PPRi de Paimpol", "20020002": "PPRi de Belle-Isle-en-Terre",
    "20110001": "PPRi du Gouessant à Lamballe", "20110002": "PPRL-i de la baie de Saint-Brieuc",
    "20170001": "PPRi de Plancoët–Saint-Lormel", "20230153": "PPRi-sm de Perros-Guirec",
    "20250004": "PPRi-sm d’Erquy et Pléneuf-Val-André",
}
TOL = 4e-5  # ≈ 3 à 4 m


def simplifie(ring):
    pts = R.dp([list(p[:2]) for p in ring], TOL)
    if len(pts) < 4:
        return None
    return [[round(x, 5), round(y, 5)] for x, y in pts]


def groupe(acc, gaspar, n, phen, rings):
    poly = [r for r in (simplifie(x) for x in rings) if r]
    if poly and len(poly[0]) >= 4:
        acc.setdefault((gaspar, n, phen), []).append(poly)


def geobretagne(acc):
    caps = R.get(f"{GB}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetCapabilities").decode()
    couches = re.findall(r"<(?:wfs:)?Name>ddtm22:(N_ZONE_ALEA_PPRN_(\d+)_S_022)</(?:wfs:)?Name>", caps)
    if not couches:
        raise RuntimeError("GéoBretagne : aucune couche d'aléa PPRi")
    for nom, gaspar in couches:
        start, n_ent = 0, 0
        while True:
            q = urllib.parse.urlencode({
                "SERVICE": "WFS", "VERSION": "2.0.0", "REQUEST": "GetFeature", "TYPENAMES": f"ddtm22:{nom}",
                "OUTPUTFORMAT": "application/json", "SRSNAME": "EPSG:4326", "COUNT": "2000", "STARTINDEX": str(start),
            })
            d = json.loads(R.get(f"{GB}?{q}"))
            feats = d.get("features") or []
            for f in feats:
                p = f["properties"]
                niv = p.get("NIVALEA")
                if niv not in NIV_GB:
                    raise RuntimeError(f"{nom} : niveau d'aléa « {niv} » inconnu")
                phen = "submersion" if str(p.get("CODERISQUE", "")).startswith("117") else "debordement"
                for poly in R.polys(f["geometry"]):
                    groupe(acc, gaspar, NIV_GB[niv], phen, poly)
            n_ent += len(feats)
            if len(feats) < 2000:
                break
            start += 2000
        R.log(f"  {NOMS.get(gaspar, gaspar)} : {n_ent} zones")


def geo_ide(acc, connus):
    q = urllib.parse.quote("AnyText LIKE '%pprn_22ddtm%'")
    xml = R.get(f"{R.CSW}?SERVICE=CSW&VERSION=2.0.2&REQUEST=GetRecords&typeNames=csw:Record&resultType=results"
                f"&elementSetName=full&maxRecords=200&constraintLanguage=CQL_TEXT&constraint_language_version=1.1.0&constraint={q}").decode()
    gaspars = sorted({g for g in re.findall(r"pprn_22ddtm(\d+)_zonealeareference", xml) if g not in connus})
    for gaspar in gaspars:
        n_ent = 0
        for niv, typ, rings in R.zones_alea(gaspar):
            lon_lat = []
            for r in rings:
                lo, la = R.l93_to_wgs(r[:, 0], r[:, 1])
                lon_lat.append(np.c_[lo, la].tolist())
            groupe(acc, gaspar, niv, "debordement" if typ == "112" else "submersion", lon_lat)
            n_ent += 1
        R.log(f"  {NOMS.get(gaspar, gaspar)} (Géo-IDE) : {n_ent} zones")
        if gaspar not in NOMS:
            NOMS[gaspar] = f"PPR {gaspar}"


def main():
    acc = {}
    geobretagne(acc)
    geo_ide(acc, {g for g, _, _ in acc})
    feats = []
    for (gaspar, n, phen), polys in sorted(acc.items()):
        feats.append({
            "type": "Feature",
            "properties": {"ppr": NOMS.get(gaspar, gaspar), "gaspar": gaspar, "n": n, "phen": phen},
            "geometry": {"type": "MultiPolygon", "coordinates": polys},
        })
    out = {
        "type": "FeatureCollection",
        "releve_le": date.today().isoformat(),
        "source": "PPRi sur GéoBretagne, PPR au standard COVADIS sur Géo-IDE",
        "niveaux": {"1": "faible", "2": "moyen", "3": "fort", "4": "très fort", "5": "zone d’expansion"},
        "features": feats,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    R.log(f"{OUT} : {len(feats)} entités, {os.path.getsize(OUT) // 1024} ko, {len({f['properties']['gaspar'] for f in feats})} PPR")


if __name__ == "__main__":
    sys.exit(main())
