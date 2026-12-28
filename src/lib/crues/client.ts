import {
  HARBORS,
  METEO_ZONES,
  OPEN_METEO,
  SOIL_LAYERS,
  STATION_BY_CODE,
} from "./catalog";
import type {
  HydroSnapshot,
  JournalEvent,
  MeteoPack,
  MeteoPackItem,
  SecoursMeteo,
  ModelPack,
  PluieMesureePack,
  PrevisionsPack,
  SoilPackItem,
  Station,
  SurcotePack,
  TidePack,
  VigiLevel,
  Vigilance,
} from "./types";
import { soilAt } from "./soil";
import { parisHourIso, parisParts, soilsCurrent, SOIL_MAX_AGE_H } from "./time";

async function getJson<T>(url: string, timeoutMs = 18000): Promise<T | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

export async function fetchHydro() {
  const data = await getJson<HydroSnapshot>("/api/hydro", 45000);
  if (!data?.observations) throw new Error("hauteurs Hub’Eau non lues");
  return data;
}

export async function fetchVigilance() {
  const data = await getJson<Vigilance>("/api/vigilance", 45000);
  if (!data?.troncons) throw new Error("vigilance non lue");
  return data;
}

/** Au-delà de 2 h, une mesure est « ancienne » (même règle que le connecteur). */
export const STALE_MS = 2 * 3600_000;

export function obsAgeMs(date: string | null | undefined, now = Date.now()) {
  if (!date) return null;
  const t = Date.parse(date);
  return Number.isFinite(t) ? Math.max(0, now - t) : null;
}

/**
 * Au-delà de 24 h, la station est muette : plus de valeur montrée. Entre 2 et
 * 24 h, la mesure reste affichée (hauteur, tendance, série, débit), datée et
 * marquée « ancienne » : Hub'Eau publie souvent avec 2 à 3 h de retard, et le
 * site ne doit pas se vider pour autant.
 */
export const SHOWN_MS = 24 * 3600_000;

export function isShown(o: { heightM: number | null; date: string | null } | undefined, now = Date.now()) {
  const age = obsAgeMs(o?.date, now);
  return !!o && o.heightM != null && age != null && age <= SHOWN_MS;
}

export function isFresh(o: { heightM: number | null; date: string | null } | undefined, now = Date.now()) {
  const age = obsAgeMs(o?.date, now);
  return !!o && o.heightM != null && age != null && age <= STALE_MS;
}

/**
 * Niveau de vigilance d'une station : celui de son tronçon dans le bulletin
 * officiel (connecteur), sinon celui du flux InfoVigiCru ; -1 si non lu ou si
 * la station n'est rattachée à aucun tronçon.
 */
export function stationLevel(
  st: Station,
  snapshot: HydroSnapshot | null,
  vigilance: Vigilance | null,
): VigiLevel {
  if (!st.troncon) return -1;
  const official = vigilance?.troncons.find((t) => t.code === st.troncon)?.level;
  if (official != null && official >= 0) return official;
  return snapshot?.vigi[st.code]?.level ?? -1;
}

/** Premier repère publié : s1, sinon s2 (station n'ayant que deux crues de référence). */
export function firstRef(st: Station) {
  return st.s1 ?? st.s2 ?? st.s3;
}

/** « 3 h », « 2 j 22 h ». */
export function formatAge(ms: number) {
  const h = Math.floor(ms / 3600_000);
  if (h < 1) return `${Math.max(1, Math.round(ms / 60_000))} min`;
  if (h < 48) return `${h} h`;
  return `${Math.floor(h / 24)} j ${h % 24} h`;
}

let meteoCache: Promise<MeteoPack | null> | null = null;
let directCache: Map<string, Promise<OmRow[]>> = new Map();
export function bustMeteo() {
  meteoCache = null;
  directCache = new Map();
}
function meteoPack() {
  return (meteoCache ??= getJson<MeteoPack>("/api/meteo-pack"));
}

export async function fetchPrevisions() {
  return (
    (await getJson<PrevisionsPack>("/api/previsions")) ?? {
      lu: false,
      error: "prévisions non lues (/api/previsions sans réponse)",
      published: 0,
      stations: {},
    }
  );
}

/** Prévision expérimentale heure par heure (connecteur Crues 22) des stations sans prévision Vigicrues. */
export async function fetchPrevisionHoraire(): Promise<ModelPack> {
  return (
    (await getJson<ModelPack>("/api/prevision-horaire")) ?? {
      lu: false,
      error: "prévision expérimentale non lue (/api/prevision-horaire sans réponse)",
      stations: {},
    }
  );
}

/** Surcote du modèle du Shom à chaque pleine mer à venir (connecteur Crues 22), gardée 30 min côté serveur. */
export async function fetchSurcote(): Promise<SurcotePack> {
  return (
    (await getJson<SurcotePack>("/api/surcote", 30000)) ?? {
      lu: false,
      luLe: null,
      error: "modèle du Shom non lu (/api/surcote sans réponse)",
      ports: [],
    }
  );
}

/** Pluie tombée aux pluviomètres de Météo-France (connecteur Crues 22), gardée 5 min côté serveur. */
export async function fetchPluieMesuree(): Promise<PluieMesureePack> {
  return (
    (await getJson<PluieMesureePack>("/api/pluie-mesuree", 30000)) ?? { lu: false, luLe: null, secteurs: {} }
  );
}

/**
 * Ports de la carte (catalogue) → ports du connecteur : la prochaine pleine
 * mer à venir de chacun, avec la surcote du Shom.
 */
const PORT_SHOM: Record<string, string> = { "st-cast": "saint-cast", erquy: "erquy", legue: "legue", paimpol: "paimpol", perros: "perros", locquemeau: "locquemeau" };

export function nextShom(pack: SurcotePack | null, harborId: string, nowIso: string) {
  const id = PORT_SHOM[harborId];
  const port = id ? pack?.ports.find((p) => p.id === id) : undefined;
  const pm = port?.pms.find((x) => x.t >= nowIso);
  return pm ? { ...pm, lieu: port!.lieu } : null;
}

type OmRow = { hourly?: Record<string, Array<number | null> | string[]>; daily?: MeteoPackItem["daily"] };

/**
 * Repli direct sur Open-Meteo quand /api/meteo-pack ne répond pas : UNE requête
 * pour toutes les zones (latitudes et longitudes en liste), partagée entre la
 * météo et les sols d'une même relecture. Un 429 (trop de demandes) est
 * réessayé deux fois, à 2 puis 5 s ; ensuite l'échec est dit à l'écran.
 */
function openMeteoZones(query: string): Promise<OmRow[]> {
  const hit = directCache.get(query);
  if (hit) return hit;
  const lats = METEO_ZONES.map((z) => z.lat).join(",");
  const lons = METEO_ZONES.map((z) => z.lon).join(",");
  const url = `${OPEN_METEO}?latitude=${lats}&longitude=${lons}&${query}`;
  const p = (async () => {
    let status = 0;
    for (const wait of [0, 2000, 5000]) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 15000);
      try {
        const res = await fetch(url, { signal: ctrl.signal });
        status = res.status;
        if (res.ok) {
          const raw = (await res.json()) as OmRow | OmRow[];
          return Array.isArray(raw) ? raw : [raw];
        }
        if (res.status !== 429) break;
      } catch {
        status = 0;
        break;
      } finally {
        clearTimeout(t);
      }
    }
    throw new Error(
      status === 429
        ? "Open-Meteo refuse pour l’instant (trop de demandes, 429) ; nouvel essai à la prochaine relecture"
        : `Open-Meteo n’a pas répondu${status ? ` (HTTP ${status})` : ""}`,
    );
  })();
  // Un échec n'est pas gardé : la relecture suivante réessaie.
  p.catch(() => directCache.delete(query));
  directCache.set(query, p);
  return p;
}

/** Prévisions par zone et heure de lecture (Open-Meteo, via le serveur ou en direct). */
type MeteoLue = { meteo: MeteoPackItem[]; at: string | null; secours: SecoursMeteo | null };

/**
 * Prévision des secteurs : celle du serveur (Open-Meteo, lu une fois par heure
 * pour tous) ; sinon Open-Meteo lu par ce navigateur. Quand le serveur n'a que
 * le secours Météo-France (pluie seule, source et calcul dits), il est montré
 * tout de suite, et `ensuite` donne Open-Meteo lu en direct s'il répond.
 */
export async function fetchMeteo(): Promise<MeteoLue & { ensuite?: Promise<MeteoLue> }> {
  const pack = await meteoPack();
  if (pack?.meteo?.length) {
    const lue = { meteo: pack.meteo, at: pack.fetchedAt ?? null, secours: pack.secours ?? null };
    return pack.secours ? { ...lue, ensuite: meteoDirecte() } : lue;
  }
  return meteoDirecte();
}

async function meteoDirecte(): Promise<MeteoLue> {
  const now = parisHourIso();
  const rows = await openMeteoZones(
    "hourly=precipitation,temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,pressure_msl&daily=precipitation_sum,temperature_2m_max,temperature_2m_min&timezone=Europe/Paris&forecast_days=5",
  );
  const meteo = METEO_ZONES.map((z, i): MeteoPackItem | null => {
    const t = rows[i];
    const hourly = t?.hourly as MeteoPackItem["hourly"] | undefined;
    if (!hourly?.time) return null;
    const n = Math.max(0, hourly.time.findIndex((x) => x >= now));
    const p = hourly.precipitation ?? [];
    return {
      id: z.id,
      name: z.name,
      zone: z.zone,
      hourly,
      daily: t?.daily ?? { time: [], precipitation_sum: [], temperature_2m_max: [], temperature_2m_min: [] },
      rainNow: p[n] ?? 0,
      rain12h: null,
      rain24h: p.slice(n, n + 24).reduce<number>((a, x) => a + (x ?? 0), 0),
    };
  }).filter((x): x is MeteoPackItem => x != null);
  if (!meteo.length) throw new Error("Open-Meteo a répondu sans prévision");
  return { meteo, at: new Date().toISOString(), secours: null };
}

/**
 * Humidité des sols à l'heure `nowIso` (Paris). Le paquet du serveur n'est
 * repris que si ses valeurs ont moins de 3 h ; sinon (cache resservi pendant
 * la nuit, par exemple) on relit Open-Meteo en direct, et en cas d'échec on
 * ne montre rien plutôt qu'une valeur de la veille.
 */
export async function fetchSols(nowIso: string): Promise<SoilPackItem[]> {
  const pack = await meteoPack();
  if (pack?.sols?.length && soilsCurrent(pack.sols, nowIso)) return pack.sols;
  const rows = await openMeteoZones(
    `hourly=${SOIL_LAYERS.map((l) => l.key).join(",")}&timezone=Europe/Paris&past_days=1&forecast_days=3`,
  ).catch((e: Error) => {
    if (pack?.sols?.length) {
      throw new Error(`valeurs du serveur de plus de ${SOIL_MAX_AGE_H} h écartées, et ${e.message.charAt(0).toLowerCase()}${e.message.slice(1)}`);
    }
    throw e;
  });
  return METEO_ZONES.map((z, i) => {
    const hourly = rows[i]?.hourly ?? { time: [] };
    const time = (hourly.time as string[]) ?? [];
    let idx = time.findIndex((t) => t >= nowIso);
    if (idx < 0) idx = Math.max(0, time.length - 1);
    return {
      id: z.id,
      name: z.name,
      zone: z.zone,
      rivers: z.rivers,
      ...soilAt(hourly, idx),
    };
  });
}

export async function fetchTides(): Promise<TidePack> {
  const pack = await getJson<TidePack>("/api/coefficient?days=8");
  return {
    harbor: pack?.harbor || "Perros-Guirec",
    source: pack?.source,
    note: pack?.note,
    events: pack?.events ?? [],
    days: pack?.days ?? [],
    nextHigh: pack?.nextHigh ?? null,
    nextLow: pack?.nextLow ?? null,
    highs: pack?.highs ?? [],
    coeffSource: pack?.coeffSource ?? null,
    coeffError: pack?.coeffError ?? null,
  };
}

export function rainNow(item: MeteoPackItem, nowIso: string) {
  const n = Math.max(0, item.hourly.time.findIndex((t) => t >= nowIso));
  const now = item.rainNow ?? item.hourly.precipitation[n] ?? 0;
  const h24 =
    item.rain24h ??
    item.hourly.precipitation.slice(n, n + 24).reduce<number>((a, x) => a + (x ?? 0), 0);
  let h12 = item.rain12h ?? null;
  if (h12 == null) {
    const past = item.hourly.time
      .map((t, i) => (t < nowIso ? item.hourly.precipitation[i] ?? 0 : 0))
      .slice(Math.max(0, n - 12), n);
    h12 = past.length ? past.reduce((a, x) => a + x, 0) : null;
  }
  return { now, h12, h24 };
}

export function dailyRain(item: MeteoPackItem, date: string) {
  const i = item.daily.time.indexOf(date);
  return i < 0 ? 0 : item.daily.precipitation_sum[i] ?? 0;
}

export function rainDays(meteo: MeteoPackItem[] | null) {
  const t = meteo?.[0];
  if (!t) return [];
  const today = parisParts().date;
  return t.daily.time
    .map((date, i) => ({
      date,
      i,
      label:
        date === today
          ? "Auj."
          : new Intl.DateTimeFormat("fr-FR", { weekday: "short" })
              .format(new Date(`${date}T12:00:00`))
              .replace(".", ""),
      isToday: date >= today && (i === 0 || t.daily.time[i - 1]! < today),
    }))
    .filter((d) => d.date >= today)
    .slice(0, 5);
}

export function etaToPeak(opts: {
  current: number | null;
  target: number;
  cmPerHour: number | null;
  forecast?: { points: { max: number }[] };
}) {
  const { current, target, cmPerHour: r, forecast } = opts;
  if (current != null && current >= target) return "atteint";
  if (forecast?.points.length) {
    const hit = forecast.points.find((p) => p.max >= target);
    if (hit) return "prévu Vigicrues";
  }
  if (current == null || r == null || r < 0.4) return "pas au rythme actuel";
  const hours = ((target - current) * 100) / r;
  if (!Number.isFinite(hours) || hours < 0) return "pas au rythme actuel";
  if (hours > 72) return "pas dans les 3 jours";
  const t = hours * 36e5;
  if (t <= 27e5) return "moins d’1 h";
  const n = t / 36e5;
  if (n < 12) {
    const h = Math.round(n);
    return h <= 1 ? "dans 1 h" : `dans ${h} h`;
  }
  return `vers ${new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(Date.now() + t))}`;
}

export function journalDiff(
  prev: HydroSnapshot | null,
  next: HydroSnapshot,
): JournalEvent[] {
  const events: JournalEvent[] = [];
  const at = new Date().toISOString();
  for (const code of Object.keys(next.observations)) {
    const st = STATION_BY_CODE[code];
    if (!st) continue;
    const oldL = prev?.vigi[code]?.level ?? -1;
    const newL = next.vigi[code]?.level ?? -1;
    if (newL >= 1 && newL > oldL) {
      events.push({
        id: `${code}-${at}-vigi`,
        at,
        code,
        title: st.name,
        detail: `Passage en vigilance ${["", "jaune", "orange", "rouge"][newL] ?? ""} · ${st.river}`,
        level: newL,
      });
    }
    const h = next.observations[code]?.heightM;
    const premier = firstRef(st);
    if (h != null && h >= premier) {
      const prevH = prev?.observations[code]?.heightM;
      if (prevH == null || prevH < premier) {
        events.push({
          id: `${code}-${at}-s1`,
          at,
          code,
          title: st.name,
          detail: `Hauteur ${h.toFixed(2)} m — plus basse crue de référence publiée (${premier.toFixed(2)} m)`,
          level: newL >= 0 ? newL : 1,
        });
      }
    }
  }
  return events;
}

export function inverseBarometerCm(hpa: number) {
  return +(1013.25 - hpa).toFixed(0);
}

export function onshore(dir: number | null) {
  if (dir == null || !Number.isFinite(dir)) return false;
  return dir >= 250 || dir <= 30;
}

export function nearestZone(lat: number, lon: number) {
  let best = METEO_ZONES[0]!;
  let d = Infinity;
  for (const z of METEO_ZONES) {
    const a = (z.lat - lat) ** 2 + (z.lon - lon) ** 2;
    if (a < d) {
      d = a;
      best = z;
    }
  }
  return best;
}

export function idxAt(times: string[], iso: string) {
  const n = times.findIndex((t) => t >= iso);
  return n < 0 ? Math.max(0, times.length - 1) : n;
}

export function harborMeteo(meteo: MeteoPackItem[] | null, nowIso: string) {
  if (!meteo?.length) return [];
  const byId = Object.fromEntries(meteo.map((m) => [m.id, m]));
  return HARBORS.map((h) => {
    const z = byId[nearestZone(h.lat, h.lon).id];
    const i = z ? idxAt(z.hourly.time, nowIso) : 0;
    const pressure = z?.hourly.pressure_msl[i] ?? null;
    const gust = z?.hourly.wind_gusts_10m[i] ?? null;
    const dir = z?.hourly.wind_direction_10m?.[i] ?? null;
    return {
      id: h.id,
      name: h.name,
      lat: h.lat,
      lon: h.lon,
      pressure,
      surgeCm: pressure == null ? null : inverseBarometerCm(pressure),
      gust,
      dir,
      onshore: onshore(dir),
    };
  });
}

export function depression(meteo: MeteoPackItem[] | null, nowIso: string) {
  if (!meteo?.length) return null;
  let hpa = Infinity;
  let gust = 0;
  for (const m of meteo) {
    const i = idxAt(m.hourly.time, nowIso);
    const p = m.hourly.pressure_msl[i];
    const g = m.hourly.wind_gusts_10m[i] ?? 0;
    if (p != null && p < hpa) hpa = p;
    if (g > gust) gust = g;
  }
  if (!Number.isFinite(hpa)) return null;
  return { hpa, surgeCm: inverseBarometerCm(hpa), gust, isLow: hpa < 1005 };
}
