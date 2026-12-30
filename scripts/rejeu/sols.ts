/** Fichier SIM2 sur l'entrée standard → sols.json : indice SWI par jour à la ville de chaque secteur. */
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { VILLES_SECTEURS, type SolsCommunes } from "../../src/lib/crues/sols-carte";

const [fichier, debut, fin] = process.argv.slice(2);
const c = JSON.parse(readFileSync(fichier!, "utf8")) as SolsCommunes;
const secteurs = Object.entries(VILLES_SECTEURS).map(([id, code]) => [id, c.carres[c.communes[code]!]!.slice(0, 2).join(";")] as const);
const lu = new Map<string, Record<string, number>>();
let col = -1;
for await (const l of createInterface({ input: process.stdin })) {
  const p = l.trim().split(";");
  if (col < 0) {
    col = p.indexOf("SWI");
    if (col < 0) throw new Error("SIM2 : en-tête inattendu");
    continue;
  }
  const jour = p[2]!.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
  // Deux jours de marge avant : le premier matin prend l'avant-veille.
  if (Date.parse(jour) < Date.parse(debut!) - 2 * 86400_000 || jour > fin!) continue;
  for (const [id, carre] of secteurs) if (carre === `${p[0]};${p[1]}`) lu.set(jour, { ...lu.get(jour), [id]: Number(p[col]) });
}
const jours = [...lu.keys()].sort();
if (!jours.length) throw new Error("SIM2 : aucun jour de la période dans ce fichier");
console.log(JSON.stringify({ jours, swi: Object.fromEntries(secteurs.map(([id]) => [id, jours.map((j) => lu.get(j)![id] ?? null)])) }));
