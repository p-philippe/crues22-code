/**
 * Surcote prévue par le Shom (pression et vent compris), lue dans `get_marees`
 * du connecteur Crues 22 à chaque pleine mer à venir : modèle du Shom au plus
 * près du port (`surcote_source: "shom_modele"`), sinon marégraphe de
 * Saint-Quay-Portrieux (`"shom"`).
 *
 * Le connecteur dit d'où vient sa valeur (`surcote_source`). Celles qu'il a
 * estimées par la pression, faute de Shom, sont écartées : le site fait déjà ce
 * calcul avec sa propre lecture de la pression.
 */
export type SurgeAtHigh = { t: string; cm: number; lieu: string };

/** Origine de la valeur, citée dans la source du bulletin. */
const LIEUX = new Map<unknown, string>([
  ["shom_modele", "modèle au plus près du port"],
  ["shom", "Saint-Quay-Portrieux"],
]);

export function shomSurges(marees: unknown): SurgeAtHigh[] {
  const ports = (marees as { ports?: unknown } | null)?.ports;
  if (!Array.isArray(ports)) return [];
  const highs = (ports[0] as { pleines_mers_a_venir?: unknown } | undefined)?.pleines_mers_a_venir;
  if (!Array.isArray(highs)) return [];
  const out: SurgeAtHigh[] = [];
  for (const h of highs) {
    const o = (h ?? {}) as { a?: unknown; surcote_cm?: unknown; surcote_source?: unknown };
    const lieu = LIEUX.get(o.surcote_source);
    if (!lieu || typeof o.surcote_cm !== "number" || !Number.isFinite(o.surcote_cm)) continue;
    if (typeof o.a !== "string" || !Number.isFinite(Date.parse(o.a))) continue;
    out.push({ t: o.a, cm: Math.round(o.surcote_cm), lieu });
  }
  return out;
}

/** Surcote de la pleine mer la plus proche de `t`, à `maxMin` minutes au plus (les deux lectures de la marée diffèrent d'une dizaine de minutes). */
export function surgeNear(surges: SurgeAtHigh[] | null | undefined, t: string, maxMin = 60): SurgeAtHigh | null {
  let best: { surge: SurgeAtHigh; gap: number } | null = null;
  for (const s of surges ?? []) {
    const gap = Math.abs(Date.parse(s.t) - Date.parse(t));
    if (gap <= maxMin * 60_000 && (!best || gap < best.gap)) best = { surge: s, gap };
  }
  return best?.surge ?? null;
}
