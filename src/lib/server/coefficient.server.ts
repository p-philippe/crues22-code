/**
 * Marées de l'accueil :
 *   - pleines et basses mers à Perros-Guirec, modèle Open-Meteo Marine (niveau
 *     de la mer au quart d'heure) recalé sur l'annuaire SHOM (`CALAGE_PERROS`) :
 *     heures à ± 10 min, cotes (zéro des cartes) à ± 0,25 m ;
 *   - coefficients lus sur api-maree.fr (clé gratuite `API_MAREE_KEY`), pas
 *     calculés ici ; sans clé ou sans réponse : « non disponible ».
 * L'annuaire du SHOM n'est pas en accès libre.
 */
import { OPEN_METEO_MARINE } from "@/lib/crues/catalog";
import { apiMareeDays, attachCoefficients, CALAGE_PERROS, parseApiMaree, recaler, type ApiMareeDay } from "@/lib/crues/tide-coeff";
import type { TideEvent, TidePack } from "@/lib/crues/types";
import { parisParts } from "@/lib/crues/time";
import { cached, fetchJson } from "./http";

const HARBOR = { name: "Perros-Guirec", lat: 48.825, lon: -3.44 };
const SOURCE = "Open-Meteo Marine recalé SHOM";
const COEFF_SOURCE = "api-maree.fr (harmoniques Ifremer / PREVIMER, CC BY)";
/** Port api-maree.fr dont on lit les coefficients : celui des heures affichées. */
const API_MAREE_SITE = "perros-guirec";
const NOTE =
  "Heures et hauteurs : modèle Open-Meteo Marine recalé sur l’annuaire SHOM de Perros-Guirec (contrôle du 30/11 au 06/12/2026), " +
  `heures à ± ${CALAGE_PERROS.margeMin} min, cotes au-dessus du zéro des cartes à ± ${String(CALAGE_PERROS.margeM).replace(".", ",")} m.`;

const EMPTY: TidePack = {
  source: "marées non lues",
  harbor: HARBOR.name,
  note: NOTE,
  days: [],
  events: [],
  nextHigh: null,
  nextLow: null,
};

type Marine = { minutely_15?: { time?: string[]; sea_level_height_msl?: Array<number | null> } };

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

function marineUrl(p: { lat: number; lon: number }) {
  return (
    `${OPEN_METEO_MARINE}?latitude=${p.lat}&longitude=${p.lon}` +
    `&minutely_15=sea_level_height_msl&timezone=Europe/Paris&past_days=1&forecast_days=8`
  );
}

/** Coefficients api-maree.fr sur la période ; erreur dite, jamais remplacée par un calcul. */
async function apiMareeCoefficients(from: string, to: string): Promise<{ days: ApiMareeDay[]; error: string | null }> {
  const key = process.env.API_MAREE_KEY;
  if (!key) return { days: [], error: "clé api-maree.fr non configurée" };
  const url =
    `https://api-maree.fr/tide-coefficients?site=${API_MAREE_SITE}` +
    `&from=${from}&to=${to}&tz=Europe/Paris`;
  try {
    const json = await fetchJson<unknown>(url, 15000, { Authorization: `Bearer ${key}` });
    const days = parseApiMaree(json);
    return days.length ? { days, error: null } : { days, error: "réponse api-maree.fr sans coefficient lisible" };
  } catch (e) {
    return { days: [], error: `api-maree.fr : ${(e as Error).message}` };
  }
}

function addDays(date: string, n: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function loadTidesUncached(): Promise<TidePack> {
  const today = parisParts().date;
  const [raw, coeffs] = await Promise.all([
    fetchJson<Marine>(marineUrl(HARBOR), 15000),
    apiMareeCoefficients(addDays(today, -1), addDays(today, 8)),
  ]);
  const time = raw.minutely_15?.time ?? [];
  const level = raw.minutely_15?.sea_level_height_msl ?? [];
  const events = recaler(tideEvents(time, level), CALAGE_PERROS);
  if (!events.length) return EMPTY;
  const now = Date.now();
  const upcoming = events.filter((e) => Date.parse(e.t) > now);
  const dates = [...new Set(time.map((t) => t.slice(0, 10)))].filter((d) => d >= today);
  const highs = attachCoefficients(coeffs.days, events.filter((e) => e.kind === "PM"));
  const days = apiMareeDays(coeffs.days, dates);
  const pick = (kind: TideEvent["kind"]) => {
    const e = upcoming.find((x) => x.kind === kind);
    return e ? { t: e.t, h: e.h } : null;
  };
  return {
    source: SOURCE,
    harbor: HARBOR.name,
    note: NOTE,
    days,
    events: events.filter((e) => Date.parse(e.t) > now - 6 * 3600_000),
    nextHigh: pick("PM"),
    nextLow: pick("BM"),
    highs: highs.filter((h) => Date.parse(h.t) > now - 12 * 3600_000),
    coeffSource: coeffs.days.length ? COEFF_SOURCE : null,
    coeffError: coeffs.error,
  };
}

export async function loadTides(days = 8): Promise<TidePack> {
  // La clé change la réponse : elle entre dans le nom du cache (sinon une lecture sans clé resterait 1 h).
  const name = `tides-shom-${process.env.API_MAREE_KEY ? "api-maree" : "sans-coeff"}`;
  const pack = await cached(name, 60 * 60 * 1000, loadTidesUncached).catch(() => EMPTY);
  const n = Number.isFinite(days) && days > 0 ? Math.min(days, pack.days.length) : pack.days.length;
  return { ...pack, days: pack.days.slice(0, n) };
}
