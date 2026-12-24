const VIGI = ["vert", "jaune", "orange", "rouge"] as const;

/** Hub’Eau débit is liters per second. */
export function litersToM3s(liters: unknown): number | null {
  if (liters == null || liters === "") return null;
  const n = Number(liters);
  if (!Number.isFinite(n)) return null;
  return +(n / 1000).toFixed(3);
}

export function formatDischarge(m3s: number | null | undefined): string {
  if (m3s == null || !Number.isFinite(m3s)) return "—";
  const abs = Math.abs(m3s);
  const digits = abs >= 10 ? 1 : abs >= 1 ? 2 : 3;
  return `${m3s.toFixed(digits).replace(".", ",")} m³/s`;
}

type TronconLevel = { name?: string; level?: number } | null | undefined;

/** Banner sentence. No level is invented when the tronçons were not read. */
export function bulletinText(troncons: TronconLevel[] | null | undefined): string {
  const read = (troncons ?? []).filter(
    (t): t is { name?: string; level: number } =>
      !!t && typeof t.level === "number" && t.level >= 0 && t.level <= 3,
  );
  if (!read.length) return "Vigilance des tronçons non lue.";
  const lvl = Math.max(...read.map((t) => t.level));
  if (lvl <= 0) {
    return "Aucune vigilance crue (vert) sur les Côtes-d’Armor. Tronçons tous au vert.";
  }
  const names = read
    .filter((t) => t.level === lvl)
    .map((t) => t.name)
    .filter(Boolean)
    .join(", ");
  let text = `Vigilance ${VIGI[lvl]} — ${names || "tronçons du 22"}.`;
  const reds = read.filter((t) => t.level === 3).length;
  const oranges = read.filter((t) => t.level === 2).length;
  if (reds) text += ` ${reds} tronçon(s) rouge.`;
  else if (oranges) text += ` ${oranges} tronçon(s) orange.`;
  return text;
}
