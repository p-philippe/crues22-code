/**
 * Référence du test de non-régression : bulletin heure par heure sur la crue
 * de février 2026, rejoué depuis le jeu de données versionné.
 *
 *   npm run rejeu:reference                       # réécrit la référence
 *   npm run rejeu:reference -- --compacter DIR    # refait d'abord le jeu depuis
 *                                                 # les sources de telecharger.sh
 *
 * À relancer quand un changement du bulletin est voulu : le diff de
 * reference.json montre alors, heure par heure, ce qui change dans ce que le
 * site aurait dit pendant la crue.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { compacter, deplier, sourcesPresentes } from "./jeu";
import { frise, lireVigilance, loadSources, type LigneFrise } from "./rejeu";

const ICI = join(dirname(fileURLToPath(import.meta.url)), "fevrier-2026");
export const FICHIERS = {
  jeu: join(ICI, "sources.json.gz"),
  vigilance: join(ICI, "vigilance.json"),
  reference: join(ICI, "reference.json"),
};
/** Du début de la première montée à la décrue (UTC). */
export const PERIODE = { de: "2026-02-10T00:00:00Z", jusqua: "2026-02-21T00:00:00Z", pasH: 1 };

export type Reference = {
  periode: typeof PERIODE;
  sources: string[];
  frise: LigneFrise[];
};

export function calculer(): Reference {
  const src = deplier(readFileSync(FICHIERS.jeu));
  return {
    periode: PERIODE,
    sources: [...sourcesPresentes(src), "bulletins du SPC (vigilance.json)"],
    frise: frise(
      src,
      lireVigilance(FICHIERS.vigilance),
      Date.parse(PERIODE.de),
      Date.parse(PERIODE.jusqua),
      PERIODE.pasH,
    ),
  };
}

function main() {
  const { values } = parseArgs({ options: { compacter: { type: "string" } } });
  if (values.compacter) {
    writeFileSync(FICHIERS.jeu, compacter(loadSources(values.compacter)));
    console.log(`jeu de données réécrit : ${FICHIERS.jeu}`);
  }
  const ref = calculer();
  writeFileSync(FICHIERS.reference, JSON.stringify(ref, null, 2) + "\n");
  const etats: Record<string, number> = {};
  for (const l of ref.frise) etats[l.etat] = (etats[l.etat] ?? 0) + 1;
  console.log(`référence réécrite : ${ref.frise.length} heures, ${JSON.stringify(etats)}`);
  console.log(`sources : ${ref.sources.join(", ")}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
