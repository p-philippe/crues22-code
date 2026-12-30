"""Communes de la carte Météo (public/meteo/communes.json).

Contours : IGN ADMIN EXPRESS par geo.api.gouv.fr (licence ouverte), simplifiés
à environ 60 m (shapely, topologie gardée), coordonnées à 4 décimales.
Point de pluie de chaque commune : celui de la carte d'Eau 22
(https://eau22.vercel.app, données D.communes[].g et D.points de la page), pour
que les deux sites affichent le même chiffre ; les cinq villes des secteurs
météo prennent le point de leur secteur (comme `communes` de
/commun/pluie-communes.json du connecteur Crues 22).

    pip install shapely requests
    python scripts/communes-meteo.py

À relancer seulement si les communes changent (fusion) ou si Eau 22 change sa grille.
"""
import json
from pathlib import Path

import requests
from shapely.geometry import mapping, shape

SORTIE = Path(__file__).resolve().parents[1] / "public" / "meteo" / "communes.json"
GEO = "https://geo.api.gouv.fr/communes?codeDepartement=22&format=geojson&geometry=contour&fields=nom,code"
EAU22 = "https://eau22.vercel.app/"
# Secteurs météo (src/lib/crues/catalog.ts, METEO_ZONES ; connecteur lib/meteo.js, SECTEURS).
SECTEURS = {"22278": [48.51, -2.77], "22113": [48.73, -3.46], "22070": [48.56, -3.15], "22136": [48.18, -2.75], "22050": [48.45, -2.04]}


def arrondi(o):
    if isinstance(o, (list, tuple)):
        if o and isinstance(o[0], (int, float)):
            return [round(o[0], 4), round(o[1], 4)]
        return [arrondi(x) for x in o]
    return o


def main():
    geo = requests.get(GEO, timeout=60).json()["features"]
    page = requests.get(EAU22, timeout=60).text
    debut = page.index("const D=") + len("const D=")
    D, _ = json.JSONDecoder().raw_decode(page[debut:])
    point = {c["c"]: D["points"][c["g"]] for c in D["communes"]}
    sortie = []
    for f in sorted(geo, key=lambda f: f["properties"]["code"]):
        c = f["properties"]["code"]
        g = mapping(shape(f["geometry"]).simplify(0.0006, preserve_topology=True))
        sortie.append({
            "type": "Feature",
            "properties": {"c": c, "n": f["properties"]["nom"], "p": SECTEURS.get(c, point[c])},
            "geometry": {"type": g["type"], "coordinates": arrondi(g["coordinates"])},
        })
    fc = {
        "type": "FeatureCollection",
        "source": "Contours des communes : IGN, ADMIN EXPRESS, par geo.api.gouv.fr (licence ouverte), simplifiés à environ 60 m. "
        "Point de pluie de chaque commune : celui de la carte d'Eau 22 (grille de 0,1°). Les cinq villes des secteurs météo "
        "(Saint-Brieuc, Lannion, Guingamp, Loudéac, Dinan) prennent le point de leur secteur, comme dans Eau 22 et l'ancien onglet Météo.",
        "features": sortie,
    }
    SORTIE.write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")))
    print(f"{len(sortie)} communes → {SORTIE} ({SORTIE.stat().st_size // 1024} ko)")


if __name__ == "__main__":
    main()
