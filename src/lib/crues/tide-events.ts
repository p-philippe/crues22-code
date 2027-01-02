import type { TideEvent } from "./types";

/** Heure locale Open-Meteo (« 2026-11-28T20:45 », Europe/Paris) → ISO. */
function parisIso(local: string) {
  for (const off of ["+01:00", "+02:00"]) {
    const iso = `${local}:00${off}`;
    const back = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Paris",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .format(new Date(iso))
      .replace(" ", "T");
    if (back === local) return new Date(iso).toISOString();
  }
  return new Date(`${local}:00+01:00`).toISOString();
}

/** Extremums locaux de la série ; sommet affiné par une parabole sur 3 points. */
export function tideEvents(time: string[], level: Array<number | null>): TideEvent[] {
  const out: TideEvent[] = [];
  for (let i = 1; i < level.length - 1; i++) {
    const a = level[i - 1];
    const b = level[i];
    const c = level[i + 1];
    if (a == null || b == null || c == null) continue;
    const high = b >= a && b > c;
    const low = b <= a && b < c;
    if (!high && !low) continue;
    const den = a - 2 * b + c;
    const shift = den === 0 ? 0 : Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / den));
    const h = b - 0.25 * (a - c) * shift;
    const t = new Date(Date.parse(parisIso(time[i]!)) + shift * 15 * 60_000).toISOString();
    out.push({ kind: high ? "PM" : "BM", t, h: +h.toFixed(2) });
  }
  return out;
}
