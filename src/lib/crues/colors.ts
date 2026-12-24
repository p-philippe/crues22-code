import type { VigiLevel } from "./types";

export const VIGI_LABEL: Record<VigiLevel, string> = {
  [-1]: "N/A",
  0: "Vert",
  1: "Jaune",
  2: "Orange",
  3: "Rouge",
};

export const VIGI_DETAIL: Record<VigiLevel, string> = {
  [-1]: "Niveau de vigilance non lu",
  0: "Vert — situation normale",
  1: "Jaune — risque de crue",
  2: "Orange — crue génératrice de débordements",
  3: "Rouge — crue majeure",
};

export function vigiBadgeClass(level: VigiLevel) {
  if (level === 0) return "bg-vigi-0 text-white";
  if (level === 1) return "bg-vigi-1 text-fg";
  if (level === 2) return "bg-vigi-2 text-white";
  if (level === 3) return "bg-vigi-3 text-white";
  return "bg-surface-2 text-muted ring-1 ring-border";
}

/** Couleurs de vigilance (mêmes valeurs que le thème). */
export function vigiHex(level: VigiLevel) {
  if (level === 0) return "#248040";
  if (level === 1) return "#e9b800";
  if (level === 2) return "#ee7d1f";
  if (level === 3) return "#d62828";
  return "#8a97a3";
}

export function maxLevel(levels: number[]): VigiLevel {
  const ok = levels.filter((l) => l >= 0);
  if (!ok.length) return -1;
  return Math.max(...ok) as VigiLevel;
}

/** Repère d'une échelle continue : à la valeur `v`, la couleur `hex`. */
export type ColorStop = { v: number; hex: string; label: string };

/**
 * Pluie (mm/jour) : mêmes bornes que les anciens paliers (1 / 8 / 20 / 40 mm).
 * La couleur d'un palier est atteinte exactement à sa borne, et varie
 * continûment entre deux bornes ; au-delà de 40 mm, rouge.
 */
export const RAIN_STOPS: ColorStop[] = [
  { v: 0, hex: "#d5dee6", label: "0" },
  { v: 1, hex: "#7fb0e8", label: "1" },
  { v: 8, hex: "#2f6fd0", label: "8" },
  { v: 20, hex: "#1d3f8f", label: "20" },
  { v: 40, hex: "#d62828", label: "40 mm" },
];

/**
 * Saturation des sols (%) : mêmes bornes que les classes (40 / 60 / 75 / 90 %),
 * couleur de la classe atteinte à sa borne, dégradé entre deux ; sec en dessous
 * de 20 %, saturé au-delà de 90 %.
 */
export const SOIL_STOPS: ColorStop[] = [
  { v: 20, hex: "#c9b38a", label: "sec" },
  { v: 40, hex: "#8cc084", label: "40" },
  { v: 60, hex: "#e9b800", label: "60" },
  { v: 75, hex: "#ee7d1f", label: "75" },
  { v: 90, hex: "#d62828", label: "90 %" },
];

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: [number, number, number]) {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

/** Couleur proportionnelle : interpolation linéaire entre les deux repères qui encadrent `x`. */
export function rampHex(stops: ColorStop[], x: number) {
  if (!Number.isFinite(x) || x <= stops[0]!.v) return stops[0]!.hex;
  const last = stops[stops.length - 1]!;
  if (x >= last.v) return last.hex;
  const i = stops.findIndex((s) => s.v > x);
  const a = stops[i - 1]!;
  const b = stops[i]!;
  const t = (x - a.v) / (b.v - a.v);
  const [ca, cb] = [rgb(a.hex), rgb(b.hex)];
  return toHex([0, 1, 2].map((k) => ca[k]! + (cb[k]! - ca[k]!) * t) as [number, number, number]);
}

/** Dégradé CSS de la légende : repères régulièrement espacés, comme leurs étiquettes. */
export function rampCss(stops: ColorStop[]) {
  const n = stops.length - 1;
  return `linear-gradient(to right, ${stops
    .map((s, i) => `${s.hex} ${((i / n) * 100).toFixed(1)}%`)
    .join(", ")})`;
}

function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const INK = "#16212b";

/**
 * Fond et texte d'un bouton coloré : le texte (blanc ou encre du thème) qui
 * contraste le plus. Pour les quelques bleus moyens où aucun n'atteint 4,5:1
 * (pluie de 5 à 7 mm environ), le fond est éclairci ou foncé juste assez.
 */
export function readableOn(hex: string): { bg: string; fg: string } {
  const fg = contrast(hex, "#ffffff") >= contrast(hex, INK) ? "#ffffff" : INK;
  const toward = rgb(fg === "#ffffff" ? "#000000" : "#ffffff");
  const from = rgb(hex);
  let bg = hex;
  for (let t = 0.02; contrast(bg, fg) < 4.5 && t <= 0.5; t += 0.02) {
    bg = toHex(
      [0, 1, 2].map((k) => from[k]! + (toward[k]! - from[k]!) * t) as [number, number, number],
    );
  }
  return { bg, fg };
}

/** Échelle de pluie (mm/jour) : bleus de plus en plus soutenus, rouge à 40 mm. */
export function rainHex(mm: number) {
  return rampHex(RAIN_STOPS, mm);
}

/** Saturation des sols, du sec au saturé. */
export function soilHex(pct: number) {
  return rampHex(SOIL_STOPS, pct);
}

/** Surcote barométrique : bleu sous la normale, chaud au-dessus. */
export function surgeHex(cm: number) {
  if (cm >= 35) return "#d62828";
  if (cm >= 20) return "#ee7d1f";
  if (cm >= 10) return "#e9b800";
  if (cm <= -10) return "#1f6aa5";
  return "#8a97a3";
}

export function soilLabel(pct: number) {
  if (pct >= 90) return "Saturé";
  if (pct >= 75) return "Très humide";
  if (pct >= 60) return "Humide";
  if (pct >= 40) return "Normal";
  return "Sec";
}

export function coeffTone(max: number | null) {
  if (max == null) return "muted";
  if (max >= 100) return "crit";
  if (max >= 85) return "warn";
  return "ok";
}
