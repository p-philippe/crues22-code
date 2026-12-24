#!/usr/bin/env node
// Recopie dans src/lib/crues/stations.json, depuis le catalogue public du
// connecteur Crues 22 (https://crues22-mcp-git.vercel.app/stations.json) :
//   - s1, s2, s3 : hauteurs des trois plus hautes crues de référence publiées
//     par le SPC dans Hydroportail (s1 null quand la station n'en a que deux) ;
//   - floods : ces crues, avec leur libellé ;
//   - troncon : rattachement officiel Vigicrues (null hors tronçon).
// Le reste (nom affiché, cours d'eau, prévision, coordonnées) n'est pas touché.
// Copie aussi le catalogue tel quel dans public/relief/stations.json, que la
// carte 3D (/relief/) relit à chaque ouverture.
// Ces valeurs ne s'éditent plus à la main : .github/workflows/catalogue.yml
// relance ce script chaque semaine.
//
//   node scripts/sync-catalogue.mjs [--fichier catalogue.json] [--verifier]

import { readFileSync, writeFileSync } from "node:fs";

const RACINE = new URL("..", import.meta.url);
const STATIONS = new URL("src/lib/crues/stations.json", RACINE);
const META = new URL("src/lib/crues/catalogue-meta.json", RACINE);
const RELIEF = new URL("public/relief/stations.json", RACINE);
export const URL_CATALOGUE = "https://crues22-mcp-git.vercel.app/stations.json";
const SCHEMA = "crues22-catalogue/1";

export function appliquer(stations, cat) {
  if (cat?.schema !== SCHEMA) throw new Error(`Catalogue au format inattendu (${cat?.schema}, attendu ${SCHEMA})`);
  const parCode = new Map(cat.stations.map((s) => [s.code, s]));
  const vus = new Set();
  const sortie = stations.map((st) => {
    const c = parCode.get(st.code);
    if (!c) throw new Error(`${st.code} absente du catalogue du connecteur`);
    if (c.seuils_m.s3 == null) throw new Error(`${st.code} : aucune crue de référence dans le catalogue`);
    vus.add(st.code);
    return {
      ...st,
      s1: c.seuils_m.s1, s2: c.seuils_m.s2, s3: c.seuils_m.s3,
      floods: ["s3", "s2", "s1"].map((k) => c.seuils[k]).filter(Boolean).map((f) => ({ label: f.evenement, height: f.hauteur_m })),
      troncon: c.troncon,
    };
  });
  const manquantes = [...parCode.keys()].filter((c) => !vus.has(c));
  if (manquantes.length) throw new Error(`Stations du catalogue absentes du site : ${manquantes.join(", ")}`);
  return sortie;
}

async function main() {
  const args = process.argv.slice(2);
  const i = args.indexOf("--fichier");
  const cat = i >= 0
    ? JSON.parse(readFileSync(args[i + 1], "utf8"))
    : await (await fetch(URL_CATALOGUE, { signal: AbortSignal.timeout(60000) })).json();
  const avant = readFileSync(STATIONS, "utf8");
  const apres = `${JSON.stringify(appliquer(JSON.parse(avant), cat), null, 2)}\n`;
  const meta = `${JSON.stringify({ releve_le: cat.releve_le, source: URL_CATALOGUE, regle_seuils: cat.regle_seuils }, null, 2)}\n`;
  const lire = (f) => { try { return readFileSync(f, "utf8"); } catch { return ""; } };
  const metaAvant = lire(META);
  const relief = `${JSON.stringify(cat, null, 1)}\n`;
  const reliefAvant = lire(RELIEF);
  if (args.includes("--verifier")) {
    if (apres !== avant || relief !== reliefAvant) { console.error("stations.json n’est pas à jour du catalogue : lancer node scripts/sync-catalogue.mjs"); process.exit(1); }
    console.log(`stations.json à jour du catalogue (relevé du ${cat.releve_le}).`);
    return;
  }
  if (apres === avant && meta === metaAvant && relief === reliefAvant) { console.log(`stations.json déjà à jour (relevé du ${cat.releve_le}).`); return; }
  writeFileSync(STATIONS, apres);
  writeFileSync(META, meta);
  writeFileSync(RELIEF, relief);
  console.log(`stations.json mis à jour depuis le catalogue (relevé du ${cat.releve_le}).`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e.message); process.exit(1); });
