/**
 * Marées : recalage des heures et hauteurs du modèle Open-Meteo Marine, et
 * coefficients lus sur api-maree.fr.
 *
 * Coefficients : le site n'en calcule pas. Ils sont lus sur api-maree.fr
 * (harmoniques Ifremer / PREVIMER, CC BY), qui demande une clé gratuite
 * (`API_MAREE_KEY`). Sans clé, ou si l'API ne répond pas, le coefficient est
 * « non disponible ».
 *
 * Heures et hauteurs : lues par le connecteur Crues 22 sur api-maree.fr. En
 * secours, modèle Open-Meteo Marine recalé (`CALAGE_PERROS`) sur l'annuaire SHOM
 * de Perros-Guirec (maree.info, 26 pleines et basses mers du 29 décembre 2026 au
 * 4 janvier 2027) : modèle en avance de 3 min (− 4 à + 9 min) ; cote = niveau du
 * modèle + 6,00 m, à 0,4 m près hors tempête (ce niveau suit aussi la pression et
 * le vent). Début décembre l'avance était de 39 min : Open-Meteo a changé depuis,
 * et le site a affiché des heures trop tardives d'environ 40 min.
 */
import type { CoeffDay, TideEvent } from "./types";

/** Recalage du modèle sur l'annuaire SHOM (voir l'en-tête). */
export const CALAGE_PERROS = { avanceMin: 3, zeroCartesM: 6.0, margeMin: 10, margeM: 0.4 } as const;

/** Heures décalées de l'avance du modèle ; hauteurs passées en cote (zéro des cartes) si `zeroCartesM`. */
export function recaler(events: TideEvent[], c: { avanceMin: number; zeroCartesM?: number }): TideEvent[] {
  return events.map((e) => ({
    ...e,
    t: new Date(Date.parse(e.t) + c.avanceMin * 60_000).toISOString(),
    h: c.zeroCartesM == null ? e.h : +(e.h + c.zeroCartesM).toFixed(2),
  }));
}

export type CoeffAtHigh = { t: string; coeff: number };

/** Pleines et basses mers du connecteur → événements, coefficients par pleine mer et par jour (heure de Paris). */
export function mareeDuConnecteur(
  extrema: Array<{ type: "pleine_mer" | "basse_mer"; a: string; hauteur_m: number; coefficient?: number }>,
): { events: TideEvent[]; highs: CoeffAtHigh[]; jours: ApiMareeDay[] } {
  const events = extrema.map((e) => ({ kind: e.type === "pleine_mer" ? ("PM" as const) : ("BM" as const), t: e.a, h: e.hauteur_m }));
  const highs = extrema.flatMap((e) => (e.type === "pleine_mer" && isCoeff(e.coefficient) ? [{ t: e.a, coeff: e.coefficient }] : []));
  const jours = new Map<string, number[]>();
  for (const h of highs) jours.set(parisDate(h.t), [...(jours.get(parisDate(h.t)) ?? []), h.coeff]);
  return { events, highs, jours: [...jours].map(([date, coefs]) => ({ date, coefs })) };
}

export type ApiMareeDay = { date: string; coefs: number[] };

const isCoeff = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 20 && (n as number) <= 120;

/**
 * Réponse de `/tide-coefficients` (`{ data: [{ date: "2026-11-30", coefs: [66, 61] }] }`) :
 * coefficients de chaque jour, dans l'ordre des pleines mers du port, sans heure.
 * Une réponse d'une autre forme donne une liste vide, donc « non disponible ».
 */
export function parseApiMaree(json: unknown): ApiMareeDay[] {
  const data = (json as { data?: unknown } | null)?.data;
  if (!Array.isArray(data)) return [];
  const out: ApiMareeDay[] = [];
  for (const d of data) {
    const o = (d ?? {}) as { date?: unknown; coefs?: unknown };
    if (typeof o.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(o.date) || !Array.isArray(o.coefs)) continue;
    const coefs = o.coefs.filter(isCoeff);
    if (coefs.length && coefs.length === o.coefs.length) out.push({ date: o.date, coefs });
  }
  return out;
}

/**
 * Rattache les coefficients du jour aux pleines mers affichées du même jour
 * (heure de Paris), dans l'ordre. Si le nombre diffère (pleine mer près de
 * minuit), ce jour n'est pas rattaché : ses coefficients restent dans `days`.
 */
export function attachCoefficients(days: ApiMareeDay[], highs: Array<{ t: string }>): CoeffAtHigh[] {
  const byDay = new Map<string, string[]>();
  for (const h of highs) {
    const d = parisDate(h.t);
    byDay.set(d, [...(byDay.get(d) ?? []), h.t]);
  }
  const out: CoeffAtHigh[] = [];
  for (const d of days) {
    const ts = byDay.get(d.date) ?? [];
    if (ts.length !== d.coefs.length) continue;
    ts.forEach((t, i) => out.push({ t, coeff: d.coefs[i]! }));
  }
  return out;
}

/** Jours api-maree.fr → matin, après-midi et maximum, pour les dates demandées. */
export function apiMareeDays(days: ApiMareeDay[], dates: string[]): CoeffDay[] {
  const byDate = new Map(days.map((d) => [d.date, d.coefs]));
  return dates.map((date) => {
    const c = byDate.get(date) ?? [];
    return { date, am: c[0] ?? null, pm: c[1] ?? null, max: c.length ? Math.max(...c) : null };
  });
}

/** Coefficient de la pleine mer lue la plus proche d'une pleine mer affichée ; null au-delà de `maxH` heures. */
export function coeffNear(highs: CoeffAtHigh[] | undefined, t: string, maxH = 3): number | null {
  const at = Date.parse(t);
  let best: CoeffAtHigh | null = null;
  for (const h of highs ?? []) {
    if (!best || Math.abs(Date.parse(h.t) - at) < Math.abs(Date.parse(best.t) - at)) best = h;
  }
  return best && Math.abs(Date.parse(best.t) - at) <= maxH * 3600_000 ? best.coeff : null;
}

function parisDate(iso: string) {
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date(iso));
}
