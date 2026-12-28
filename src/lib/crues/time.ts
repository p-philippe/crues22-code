export function clockParis(d = new Date()) {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

/** « 14:05 » le jour même, « 2 déc. à 14:05 » sinon (heure de Paris). */
export function whenParis(d: Date, now = new Date()) {
  const day = (x: Date) =>
    new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Europe/Paris",
      day: "numeric",
      month: "short",
    }).format(x);
  return day(d) === day(now) ? clockParis(d) : `${day(d)} à ${clockParis(d)}`;
}

export function stampParis(d = new Date()) {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function parisHourIso(d = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:00`;
}

export function parisParts(d = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return {
    date: `${g("year")}-${g("month")}-${g("day")}`,
    hour: Number(g("hour")),
    minute: Number(g("minute")),
  };
}

/** Next bulletin slot: 06:30 or 16:30 Paris, plus 5s. */
export function nextBulletinDelay(d = new Date()) {
  const p = parisParts(d);
  const n = p.hour * 60 + p.minute;
  const slot = n < 390 ? 390 : n < 990 ? 990 : 1830;
  return (slot - n) * 60 * 1000 + 5000;
}

export function currentBulletinSlot(d = new Date()) {
  const p = parisParts(d);
  const n = p.hour * 60 + p.minute;
  if (n < 390 || n >= 990) return "16:30";
  return "06:30";
}

export function weekdayShort(date: string) {
  const t = new Date(`${date}T12:00:00`);
  return new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short" }).format(t);
}

export function hhmm(iso: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** Au-delà, une valeur d'humidité des sols n'est plus montrée comme actuelle. */
export const SOIL_MAX_AGE_H = 3;

/** Écart en heures entre deux heures locales « AAAA-MM-JJTHH:MM » (Paris). */
export function localHoursBetween(from: string, to: string) {
  return (Date.parse(`${to.slice(0, 16)}:00Z`) - Date.parse(`${from.slice(0, 16)}:00Z`)) / 3600_000;
}

/** Toutes les zones ont une valeur de moins de 3 h (et pas plus d'1 h en avance). */
export function soilsCurrent(sols: Array<{ at: string | null }>, nowIso: string) {
  return (
    sols.length > 0 &&
    sols.every((s) => {
      if (!s.at) return false;
      const h = localHoursBetween(s.at, nowIso);
      return Number.isFinite(h) && h <= SOIL_MAX_AGE_H && h >= -1;
    })
  );
}

/**
 * La prévision 48 h lue n'est pas celle d'aujourd'hui et le calcul du
 * matin (07:05 UTC ; tout est compté en UTC) a commencé : elle peut être remplacée d'une
 * minute à l'autre, il faut la relire souvent.
 */
export function nouvellePrevisionAttendue(emission: string, now = new Date()) {
  return emission < now.toISOString().slice(0, 10) && now.getUTCHours() >= 7;
}
