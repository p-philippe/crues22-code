/** Formats d'affichage, à la française (virgule décimale). */

export function fr(v: number, digits = 2) {
  return v.toFixed(digits).replace(".", ",");
}

export function fmtM(v: number | null | undefined, digits = 2) {
  return v == null || !Number.isFinite(v) ? "n.d." : `${fr(v, digits)} m`;
}

export function fmtCmH(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return "—";
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${fr(Math.abs(v), 1)} cm/h`;
}

/** Écart signé en mètres : « −1,49 m » sous le repère, « +0,12 m » au-dessus. */
export function fmtGap(v: number) {
  return `${v >= 0 ? "+" : "−"}${fr(Math.abs(v))} m`;
}

export const TREND_ARROW: Record<string, string> = {
  hausse: "↗",
  baisse: "↘",
  stable: "→",
};
