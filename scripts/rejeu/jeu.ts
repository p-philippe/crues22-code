/**
 * Jeu de données d'un épisode, compact et versionné, pour le test de
 * non-régression du bulletin (`rejeu.test.ts`).
 *
 * Les sources brutes téléchargées par `telecharger.sh` pèsent ~30 Mo (JSON
 * Hydroportail) : on n'en garde que ce que le rejeu lit — hauteur en mm sur la
 * grille de 5 min, prévisions Open-Meteo, niveau de la mer — dans un JSON gzip
 * de quelques centaines de ko.
 */
import { gunzipSync, gzipSync } from "node:zlib";
import type { Sources } from "./rejeu";

const PAS_MS = 5 * 60_000;

type Serie = { t0: string; v: Array<number | null> };
type Jeu = {
  version: 1;
  hauteurs: Record<string, Serie>;
  meteo: Sources["meteo"];
  sols: Sources["sols"];
  mer: Sources["mer"];
};

/** Hauteurs sur la grille de 5 min (null : pas de mesure), le reste tel quel. */
export function compacter(src: Sources): Buffer {
  const hauteurs: Record<string, Serie> = {};
  for (const [code, pts] of [...src.heights].sort(([a], [b]) => a.localeCompare(b))) {
    if (!pts.length) continue;
    const t0 = pts[0]!.t;
    const v: Array<number | null> = [];
    for (const p of pts) {
      const i = Math.round((p.t - t0) / PAS_MS);
      if (Math.abs(p.t - t0 - i * PAS_MS) > 1000)
        throw new Error(`${code} : mesure hors grille de 5 min`);
      while (v.length < i) v.push(null);
      v[i] = Math.round(p.h * 1000);
    }
    hauteurs[code] = { t0: new Date(t0).toISOString(), v };
  }
  const jeu: Jeu = { version: 1, hauteurs, meteo: src.meteo, sols: src.sols, mer: src.mer };
  // gzip de Node : en-tête sans date, le même jeu donne le même fichier.
  return gzipSync(JSON.stringify(jeu), { level: 9 });
}

export function deplier(buf: Buffer): Sources {
  const jeu = JSON.parse(gunzipSync(buf).toString("utf8")) as Jeu;
  if (jeu.version !== 1) throw new Error(`jeu de données en version ${jeu.version}, attendu 1`);
  const heights = new Map(
    Object.entries(jeu.hauteurs).map(([code, s]) => {
      const t0 = Date.parse(s.t0);
      const pts = s.v.flatMap((mm, i) =>
        mm == null ? [] : [{ t: t0 + i * PAS_MS, h: mm / 1000 }],
      );
      return [code, pts];
    }),
  );
  return { heights, meteo: jeu.meteo, sols: jeu.sols, mer: jeu.mer };
}

/** Sources présentes dans le jeu, pour le dire dans la référence. */
export function sourcesPresentes(src: Sources): string[] {
  return [
    src.heights.size ? `hauteurs (${src.heights.size} stations)` : null,
    src.meteo ? "prévisions météo" : null,
    src.sols ? "humidité des sols" : null,
    src.mer ? "niveau de la mer" : null,
  ].filter((x): x is string => x != null);
}
