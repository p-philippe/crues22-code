/**
 * Bilan d'un rejeu : les alertes « S1 sous 12 h » et « à moins de 30 cm de S1 »
 * du bulletin comparées à ce qui s'est passé ensuite, pour les règles actuelles
 * et quelques variantes de `SEUILS`.
 *
 *   npx tsx scripts/rejeu/bilan.ts --donnees DIR --vigilance FICHIER --de ISO --jusqua ISO
 *
 * Franchissement = première mesure au cm ≥ S1 après 24 h sous S1 (S2 pour Jugon).
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { composeBulletin, SEUILS } from "../../src/lib/crues/bulletin.mjs";
import { STATIONS } from "../../src/lib/crues/catalog";
import { bricksAt, loadSources } from "./rejeu";
const { values } = parseArgs({
  options: {
    donnees: { type: "string" },
    vigilance: { type: "string" },
    de: { type: "string" },
    jusqua: { type: "string" },
  },
});
const DIR = values.donnees!;
const spc = JSON.parse(readFileSync(values.vigilance!, "utf8")).bulletins;
const SRC = loadSources(DIR);
const H = SRC.heights;
const HOUR = 3600_000;
const ref = (c: string) => {
  const s = STATIONS.find((x) => x.code === c)!;
  return s.s1 ?? s.s2!;
};
const reached = (c: string, t0: number, t1: number) =>
  (H.get(c) ?? []).some((p) => p.t > t0 && p.t <= t1 && Math.round(p.h * 100) / 100 >= ref(c));
const from = Date.parse(values.de!),
  to = Date.parse(values.jusqua!);
const frames: Array<{ t: number; bricks: ReturnType<typeof bricksAt>["bricks"] }> = [];
for (let t = from; t <= to; t += HOUR) frames.push({ t, bricks: bricksAt(SRC, spc, t).bricks });
// Franchissements : premier relevé ≥ S1 après 24 h sous S1.
const crossings: Array<{ c: string; t: number }> = [];
for (const [c, pts] of H) {
  let last = -Infinity;
  for (const p of pts) {
    if (Math.round(p.h * 100) / 100 >= ref(c)) {
      if (p.t - last > 24 * HOUR && p.t >= from + 24 * HOUR && p.t <= to)
        crossings.push({ c, t: p.t });
      last = p.t;
    }
  }
}
type V = { nom: string; seuils?: Partial<typeof SEUILS>; persist?: boolean };
const variantes: V[] = [
  { nom: "actuel (12 h, 30 cm)" },
  { nom: "horizon 6 h", seuils: { horizonS1H: 6 } },
  { nom: "proche 15 cm", seuils: { procheS1M: 0.15 } },
  { nom: "confirmé 2 lectures (T et T-1 h)", persist: true },
  { nom: "6 h + 15 cm + confirmé", seuils: { horizonS1H: 6, procheS1M: 0.15 }, persist: true },
];
const base = { ...SEUILS };
for (const v of variantes) {
  Object.assign(SEUILS, base, v.seuils ?? {});
  const alerts = frames.map(
    (f) =>
      new Set(
        composeBulletin(f.bricks)
          .points.map((p: { id: string }) => p.id)
          .filter((id: string) => /^(eta|proche)-/.test(id))
          .map((id: string) => id.split("-")[1]),
      ),
  );
  const on = alerts.map((set, i) =>
    v.persist ? new Set([...set].filter((c) => i > 0 && alerts[i - 1]!.has(c))) : set,
  );
  let n = 0,
    ok = 0,
    flips = 0,
    near10 = 0;
  const maxIn = (c: string, t0: number, t1: number) =>
    Math.max(0, ...(H.get(c) ?? []).filter((p) => p.t > t0 && p.t <= t1).map((p) => p.h));
  on.forEach((set, i) => {
    for (const c of set) {
      n++;
      if (reached(c, frames[i]!.t, frames[i]!.t + 12 * HOUR)) ok++;
      if (maxIn(c, frames[i]!.t, frames[i]!.t + 12 * HOUR) >= ref(c) - 0.1) near10++;
    }
    if (i)
      for (const c of new Set([...set, ...on[i - 1]!]))
        if (set.has(c) !== on[i - 1]!.has(c)) flips++;
  });
  const leads = crossings.map(({ c, t }) => {
    const i = frames.findIndex((f) => f.t > t - 24 * HOUR && on[frames.indexOf(f)]!.has(c));
    return i < 0 || frames[i]!.t > t ? null : (t - frames[i]!.t) / HOUR;
  });
  const vus = leads.filter((x) => x != null) as number[];
  console.log(
    `${v.nom.padEnd(34)} alertes-heures ${String(n).padStart(4)} | suivies de S1 sous 12 h ${String(Math.round((100 * ok) / Math.max(n, 1))).padStart(3)} % | à 10 cm de S1 ${String(Math.round((100 * near10) / Math.max(n, 1))).padStart(3)} % | apparitions/disparitions ${String(flips).padStart(4)} | franchissements annoncés ${vus.length}/${crossings.length}, avance médiane ${vus.sort((a, b) => a - b)[Math.floor(vus.length / 2)]?.toFixed(0)} h, min ${Math.min(...vus).toFixed(0)} h`,
  );
}
