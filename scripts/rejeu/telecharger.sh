#!/usr/bin/env bash
# Rejeu du bulletin Crues 22 : télécharge les sources d'un épisode passé.
#
#   scripts/rejeu/telecharger.sh 2026-02-08 2026-02-22 scripts/rejeu/donnees/fevrier-2026
#
# - Hauteurs brutes des 27 stations : Hydroportail (Hub'Eau ne garde qu'un mois).
#   Données « brutes », les plus proches de ce que le site lisait en temps réel.
# - Pluie, pression, rafales et vent tels que prévus 0 à 3 jours avant :
#   Open-Meteo « previous runs » (secteurs météo du site).
# - Humidité du sol : indice SWI de Météo-France (SIM2), à la ville des secteurs.
# - Niveau de la mer à Perros-Guirec : Open-Meteo Marine.
#
# Une requête par station, 2 s d'écart : Hydroportail est un service public.
set -euo pipefail

DEBUT=${1:?date de début AAAA-MM-JJ}
FIN=${2:?date de fin AAAA-MM-JJ}
DIR=${3:?dossier de sortie}
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
mkdir -p "$DIR/hauteurs"

fr() { date -u -d "$1" +%d/%m/%Y; }

CODES=$(node -e "for (const s of require('$ROOT/src/lib/crues/stations.json')) console.log(s.code)")
for code in $CODES; do
  out="$DIR/hauteurs/$code.json"
  [ -s "$out" ] && continue
  curl -sf -m 120 -G -H 'X-Requested-With: XMLHttpRequest' -o "$out" \
    "https://hydro.eaufrance.fr/stationhydro/ajax/$code/series" \
    --data-urlencode "hydro_series[startAt]=$(fr "$DEBUT")" \
    --data-urlencode "hydro_series[endAt]=$(fr "$FIN")" \
    --data-urlencode "hydro_series[variableType]=simple_and_interpolated_and_hourly_variable" \
    --data-urlencode "hydro_series[simpleAndInterpolatedAndHourlyVariable]=H" \
    --data-urlencode "hydro_series[statusData]=raw" || { echo "$code : échec" >&2; rm -f "$out"; }
  echo "$code"
  sleep 2
done

# Les secteurs météo du site (src/lib/crues/catalog.ts), dans le même ordre.
ZONES=$(cd "$ROOT" && npx tsx -e "import { METEO_ZONES } from './src/lib/crues/catalog.ts'; console.log(METEO_ZONES.map((z) => z.lat).join(',') + ' ' + METEO_ZONES.map((z) => z.lon).join(','))")
LATS=${ZONES% *}
LONS=${ZONES#* }

VARS=""
for v in precipitation pressure_msl wind_gusts_10m wind_direction_10m; do
  VARS="$VARS,$v"
  for d in 1 2 3; do VARS="$VARS,${v}_previous_day$d"; done
done
# Une requête par secteur : la requête groupée met près d'une minute à être
# calculée et sa réponse peut arriver tronquée. Assemblées dans l'ordre de METEO_ZONES.
IFS=, read -ra LAT <<< "$LATS"
IFS=, read -ra LON <<< "$LONS"
TMP=$(mktemp -d)
for k in "${!LAT[@]}"; do
  curl -sf -m 280 -o "$TMP/$k.json" \
    "https://previous-runs-api.open-meteo.com/v1/forecast?latitude=${LAT[$k]}&longitude=${LON[$k]}&start_date=$DEBUT&end_date=$FIN&hourly=${VARS#,}&timezone=Europe/Paris"
  sleep 5
done
node -e '
  const fs = require("fs");
  const [sortie, ...fichiers] = process.argv.slice(1);
  const zones = fichiers.map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
  const err = zones.find((z) => z.error);
  if (err) { console.error("Open-Meteo :", err.reason); process.exit(1); }
  fs.writeFileSync(sortie, JSON.stringify(zones));
' "$DIR/meteo-previsions.json" $(for k in "${!LAT[@]}"; do echo "$TMP/$k.json"; done)
rm -rf "$TMP"
echo "meteo-previsions.json"

SIM2=${SIM2:-https://meteofrance.s3.sbg.io.cloud.ovh.net/data/REF_CC/SIM/QUOT_SIM2_latest.csv.gz}
# « latest » : 60 derniers jours ; pour une crue plus ancienne, donner dans SIM2 l'adresse du
# fichier de la période (data.gouv.fr, « Données changement climatique – SIM quotidienne »).
curl -sf -m 60 https://crues22-mcp-git.vercel.app/commun/sols-communes.json -o "$DIR/carres.json"
curl -sf -m 600 "$SIM2" | gunzip | (cd "$ROOT" && npx tsx scripts/rejeu/sols.ts "$DIR/carres.json" "$DEBUT" "$FIN") > "$DIR/sols.json"
echo "sols.json"

curl -sf -m 120 -o "$DIR/mer-perros.json" \
  "https://marine-api.open-meteo.com/v1/marine?latitude=48.825&longitude=-3.44&minutely_15=sea_level_height_msl&timezone=Europe/Paris&start_date=$DEBUT&end_date=$FIN"
echo "mer-perros.json"
