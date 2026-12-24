export type TrendLabel = "hausse" | "baisse" | "stable" | "insuffisant";

const HOUR = 3_600_000;

/**
 * Tendance des 3 dernières heures à partir des mesures brutes (t en ms, h en m),
 * mêmes règles que le connecteur Crues 22 : variation de plus de 2 cm sur la
 * fenêtre = hausse ou baisse ; vitesse en cm/h sur la durée réellement couverte.
 */
export function tendance(pts: Array<{ t: number; h: number }>, windowH = 3) {
  if (pts.length < 2) return { label: "insuffisant" as TrendLabel, cmh: 0, deltaM: 0, hours: 0 };
  const last = pts[pts.length - 1]!;
  const win = pts.filter((p) => p.t >= last.t - windowH * HOUR);
  const first = win[0]!;
  const delta = +(last.h - first.h).toFixed(3);
  const hours = Math.max(0.25, (last.t - first.t) / HOUR);
  return {
    label: (delta > 0.02 ? "hausse" : delta < -0.02 ? "baisse" : "stable") as TrendLabel,
    cmh: +((delta * 100) / hours).toFixed(1),
    /** Variation (m) et durée (h) de la fenêtre réellement couverte. */
    deltaM: delta,
    hours: +((last.t - first.t) / HOUR).toFixed(2),
  };
}
