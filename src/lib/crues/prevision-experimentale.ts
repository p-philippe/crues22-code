/**
 * Prévision EXPÉRIMENTALE heure par heure du site Crues 22 (connecteur,
 * `get_prevision_horaire`), là où Vigicrues ne publie aucune prévision.
 * Fonctions pures : lecture de la réponse du connecteur, et règle
 * d'affichage (jamais à la place d'une prévision Vigicrues).
 */
import type { ModelPack, ModelStation, PrevisionsPack } from "./types";

type Brut = Record<string, any>;

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Réponse du connecteur → stations, points heure par heure (hauteur centrale, basse, haute). */
export function parseModel(r: Brut): ModelPack {
  const stations: Record<string, ModelStation> = {};
  for (const s of (Array.isArray(r?.stations) ? r.stations : []) as Brut[]) {
    if (typeof s?.code !== "string") continue;
    const points = ((Array.isArray(s.points) ? s.points : []) as Brut[])
      .map((p) => ({ t: p?.date, moy: num(p?.centrale), min: num(p?.basse), max: num(p?.haute) }))
      .filter(
        (p): p is { t: string; moy: number; min: number; max: number } =>
          typeof p.t === "string" &&
          p.moy != null &&
          p.min != null &&
          p.max != null &&
          p.min <= p.moy &&
          p.moy <= p.max &&
          Math.abs(p.max) <= 15,
      );
    const ph = s.plus_haute;
    stations[s.code] = {
      nom: typeof s.nom === "string" ? s.nom : s.code,
      etat: typeof s.etat === "string" ? s.etat : "indisponible",
      motif: typeof s.motif === "string" ? s.motif : undefined,
      emission: typeof s.emission === "string" ? s.emission : undefined,
      depart: num(s.hauteur_depart_m) ?? undefined,
      points,
      plusHaute:
        num(ph?.centrale?.m) != null && num(ph?.haute?.m) != null
          ? {
              centrale: { date: ph.centrale.date, m: ph.centrale.m },
              haute: { date: ph.haute.date, m: ph.haute.m },
            }
          : undefined,
    };
  }
  return {
    lu: true,
    calculeLe: typeof r?.calcule_le === "string" ? r.calcule_le : undefined,
    lecture: typeof r?.lecture === "string" ? r.lecture : undefined,
    stations,
  };
}

/** Courbe à tracer : prévision calculée avec au moins un point. */
export const courbeDisponible = (m: ModelStation | undefined): boolean =>
  m?.etat === "prevision" && m.points.length > 0;

/** Ce que la carte montre d'une station : qui la prévoit en ce moment. */
export type EtatPrevision = "vigicrues" | "site" | "aucune" | "non_lue" | "lecture";

/** Une courbe n'est à jour que si elle va encore au-delà de maintenant. */
export const encoreValable = (points: { t: string }[] | undefined, now: number): boolean =>
  !!points?.some((p) => Date.parse(p.t) > now);

/** Vigicrues a-t-il été lu pour cette station ? */
const vigicruesLu = (code: string, v: PrevisionsPack | null | undefined): boolean =>
  !!v?.lu && !v.nonLues?.includes(code);

/**
 * Prévision expérimentale à montrer pour une station, ou rien : jamais quand
 * Vigicrues a une prévision en cours ; pour une station qu'il suit, pas non plus
 * tant que sa publication n'a pas été lue.
 */
export function previsionExperimentale(
  station: { code: string; predicted: boolean },
  vigicrues: PrevisionsPack | null | undefined,
  site: ModelPack | null | undefined,
  now: number,
): ModelStation | undefined {
  const publiee = vigicrues?.stations[station.code];
  if (encoreValable(publiee?.points, now)) return undefined;
  if ((station.predicted || publiee?.points.length) && !vigicruesLu(station.code, vigicrues)) return undefined;
  return site?.stations[station.code];
}

export function etatPrevision(
  station: { code: string; predicted: boolean },
  vigicrues: PrevisionsPack | null | undefined,
  site: ModelPack | null | undefined,
  now: number,
): EtatPrevision {
  const publiee = vigicrues?.stations[station.code];
  if (encoreValable(publiee?.points, now)) return "vigicrues";
  if (station.predicted || publiee?.points.length) {
    if (!vigicrues) return "lecture";
    if (!vigicruesLu(station.code, vigicrues)) return "non_lue";
  }
  if (!site) return "lecture";
  if (!site.lu) return "non_lue";
  const m = site.stations[station.code];
  return courbeDisponible(m) && encoreValable(m!.points, now) ? "site" : "aucune";
}
