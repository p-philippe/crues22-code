import { METEO_ZONES, OPEN_METEO, SOIL_LAYERS } from "@/lib/crues/catalog";
import { soilAt } from "@/lib/crues/soil";
import type { MeteoPack, MeteoPackItem, SoilPackItem } from "@/lib/crues/types";
import { parisHourIso } from "@/lib/crues/time";
import { cached, fetchJson } from "./http";

type OmMeteo = {
  hourly?: {
    time?: string[];
    precipitation?: Array<number | null>;
    temperature_2m?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
    wind_gusts_10m?: Array<number | null>;
    wind_direction_10m?: Array<number | null>;
    pressure_msl?: Array<number | null>;
    [k: string]: unknown;
  };
  daily?: {
    time?: string[];
    precipitation_sum?: Array<number | null>;
    temperature_2m_max?: Array<number | null>;
    temperature_2m_min?: Array<number | null>;
  };
};

function rainStats(
  hourly: NonNullable<OmMeteo["hourly"]>,
  nowIso: string,
): { rainNow: number; rain12h: number | null; rain24h: number } {
  const time = hourly.time ?? [];
  const p = hourly.precipitation ?? [];
  const n = Math.max(0, time.findIndex((t) => t >= nowIso));
  const rainNow = p[n] ?? 0;
  const rain24h = p.slice(n, n + 24).reduce<number>((a, x) => a + (x ?? 0), 0);
  const past = time
    .map((t, i) => (t < nowIso ? p[i] ?? 0 : 0))
    .slice(Math.max(0, n - 12), n);
  const rain12h = past.length ? past.reduce((a, x) => a + x, 0) : null;
  return { rainNow, rain12h, rain24h };
}

function asList(raw: OmMeteo | OmMeteo[], n: number): OmMeteo[] {
  if (Array.isArray(raw)) return raw;
  return Array.from({ length: n }, () => raw);
}

async function fetchOm(url: string): Promise<OmMeteo | OmMeteo[]> {
  let last = "meteo";
  for (let i = 0; i < 3; i++) {
    try {
      return await fetchJson<OmMeteo | OmMeteo[]>(url, 14000);
    } catch (err) {
      last = err instanceof Error ? err.message : "meteo";
      if (!last.includes("429") || i === 2) break;
      await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    }
  }
  throw new Error(last);
}

async function loadMeteoUncached(): Promise<MeteoPack> {
  const nowIso = parisHourIso();
  const lats = METEO_ZONES.map((z) => z.lat).join(",");
  const lons = METEO_ZONES.map((z) => z.lon).join(",");
  const soilKeys = SOIL_LAYERS.map((l) => l.key).join(",");
  const meteoQ =
    "hourly=precipitation,temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,pressure_msl" +
    "&daily=precipitation_sum,temperature_2m_max,temperature_2m_min" +
    "&timezone=Europe/Paris&forecast_days=5";
  const soilQ = `hourly=${soilKeys}&timezone=Europe/Paris&past_days=1&forecast_days=3`;

  const [meteoRaw, soilRaw] = await Promise.all([
    fetchOm(`${OPEN_METEO}?latitude=${lats}&longitude=${lons}&${meteoQ}`),
    fetchOm(`${OPEN_METEO}?latitude=${lats}&longitude=${lons}&${soilQ}`),
  ]);
  const meteos = asList(meteoRaw, METEO_ZONES.length);
  const soils = asList(soilRaw, METEO_ZONES.length);

  const pairs = METEO_ZONES.map((z, i) => {
    const meteo = meteos[i] ?? {};
    const soil = soils[i] ?? {};
    const hourly = {
      time: meteo.hourly?.time ?? [],
      precipitation: meteo.hourly?.precipitation ?? [],
      temperature_2m: meteo.hourly?.temperature_2m ?? [],
      wind_speed_10m: meteo.hourly?.wind_speed_10m ?? [],
      wind_gusts_10m: meteo.hourly?.wind_gusts_10m ?? [],
      wind_direction_10m: meteo.hourly?.wind_direction_10m ?? [],
      pressure_msl: meteo.hourly?.pressure_msl ?? [],
    };
    const rains = rainStats(hourly, nowIso);
    const item: MeteoPackItem = {
      id: z.id,
      name: z.name,
      zone: z.zone,
      hourly,
      daily: {
        time: meteo.daily?.time ?? [],
        precipitation_sum: meteo.daily?.precipitation_sum ?? [],
        temperature_2m_max: meteo.daily?.temperature_2m_max ?? [],
        temperature_2m_min: meteo.daily?.temperature_2m_min ?? [],
      },
      ...rains,
    };
    const soilHourly = (soil.hourly ?? {}) as Record<
      string,
      Array<number | null> | string[]
    >;
    const times = (soilHourly.time as string[]) ?? [];
    let idx = times.findIndex((t) => t >= nowIso);
    if (idx < 0) idx = Math.max(0, times.length - 1);
    const sol: SoilPackItem = {
      id: z.id,
      name: z.name,
      zone: z.zone,
      rivers: z.rivers,
      ...soilAt(soilHourly, idx),
    };
    return { item, sol };
  });

  return {
    source: "open-meteo",
    fetchedAt: new Date().toISOString(),
    meteo: pairs.map((p) => p.item),
    sols: pairs.map((p) => p.sol),
  };
}

export async function loadMeteoPack(): Promise<MeteoPack> {
  try {
    // Le dernier paquet (24 h au plus) est servi d'emblée, daté (`fetchedAt`),
    // et relu en arrière-plan : Open-Meteo met jusqu'à 10 s depuis Vercel. Les
    // sols d'un paquet de plus de 3 h ne sont jamais montrés comme actuels :
    // la page les relit alors directement (`soilsCurrent`).
    return await cached("meteo-pack", 120_000, loadMeteoUncached, 24 * 3600_000);
  } catch {
    return { source: "open-meteo", meteo: [], sols: [] };
  }
}
