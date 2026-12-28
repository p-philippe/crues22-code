/**
 * Pluie et sols : UNE lecture d'Open-Meteo par heure, partagée par Crues 22
 * (pages, bulletin, archive), son connecteur et Ruissellement 22
 * (/api/meteo-commun). Relue par la première demande après HH:05, au plus tard
 * par le passage horaire du site (/api/archive, vite.config.ts). Le connecteur
 * et Ruissellement 22 lisent Open-Meteo eux-mêmes si ce site ne répond pas.
 *
 * Secours des pages (carte, onglet Météo, bulletin) : si Open-Meteo ne répond
 * pas ou que sa dernière lecture a plus de 3 h, la pluie prévue vient de
 * Météo-France en direct (AROME puis ARPEGE), relevé publié par le connecteur
 * Crues 22 (/pluie-mf.json), avec sa source et l'heure de ses calculs.
 * /api/meteo-commun reste Open-Meteo seul : le connecteur a son propre secours.
 */
import { METEO_ZONES, OPEN_METEO, SOIL_LAYERS } from "@/lib/crues/catalog";
import {
  depuisRelecture,
  paquetMeteo,
  secoursMeteoFrance,
  type MeteoCommune,
  type MeteoVille,
  type OmUnix,
  type ReleveMf,
} from "@/lib/crues/meteo-commune";
import type { MeteoPack } from "@/lib/crues/types";
import { cached, fetchJson } from "./http";

/** Point et modèle de Ruissellement 22 (site/lieu.json, site/api/ de ce dépôt). */
const VILLE = { lat: 48.514, lon: -2.765, modele: "meteofrance_seamless" };
/** Relevé du secours Météo-France, publié par le connecteur Crues 22. */
const RELEVE_MF =
  process.env.CRUES22_PLUIE_MF ?? "https://crues22-mcp-git.vercel.app/pluie-mf.json";
/** Au-delà, la dernière lecture d'Open-Meteo cède la place au secours (même règle que les sols). */
const SECOURS_APRES_MS = 3 * 3600_000;
const CALCUL_AROME =
  "https://api.open-meteo.com/data/meteofrance_arome_france0025/static/meta.json";

async function fetchOm<T>(url: string): Promise<T> {
  let last = "meteo";
  for (let i = 0; i < 3; i++) {
    try {
      return await fetchJson<T>(url, 14000);
    } catch (err) {
      last = err instanceof Error ? err.message : "meteo";
      if (!last.includes("429") || i === 2) break;
      await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    }
  }
  throw new Error(last);
}

async function lireZones(query: string): Promise<OmUnix[]> {
  const lats = METEO_ZONES.map((z) => z.lat).join(",");
  const lons = METEO_ZONES.map((z) => z.lon).join(",");
  const x = await fetchOm<OmUnix[]>(
    `${OPEN_METEO}?latitude=${lats}&longitude=${lons}&${query}&timezone=Europe/Paris&timeformat=unixtime`,
  );
  if (
    !Array.isArray(x) ||
    x.length !== METEO_ZONES.length ||
    !x.every((z) => z?.hourly?.time?.length)
  ) {
    throw new Error("Open-Meteo : réponse au format inattendu");
  }
  return x;
}

const JOUR = 24 * 3600_000;
const luLe = () => new Date().toISOString();

// Trois lectures gardées à part : l'échec de l'une ne fait pas perdre les
// autres, et elle garde sa dernière valeur (24 h au plus, datée), servie
// d'emblée pendant la relecture en arrière-plan.
const lirePrevision = () =>
  cached("meteo-commune-prevision", depuisRelecture(), async () => {
    // Un jour de plus que l'affichage : une lecture d'avant minuit reste complète après.
    const zones = await lireZones(
      "hourly=precipitation,temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,pressure_msl" +
        "&daily=precipitation_sum,temperature_2m_max,temperature_2m_min&forecast_days=6",
    );
    return { lu_le: luLe(), zones };
  }, JOUR);

const lireSols = () =>
  cached("meteo-commune-sols", depuisRelecture(), async () => {
    const cles = SOIL_LAYERS.map((l) => l.key).join(",");
    const zones = await lireZones(`hourly=${cles}&past_days=1&forecast_days=3`);
    return { lu_le: luLe(), zones };
  }, JOUR);

const lireVille = () =>
  cached("meteo-commune-ville", depuisRelecture(), async (): Promise<MeteoVille> => {
    const [ville, calcul] = await Promise.all([
      // 14 jours passés : Ruissellement 22 y prend les jours que Météo-France n'a pas encore publiés.
      fetchOm<OmUnix>(
        `${OPEN_METEO}?latitude=${VILLE.lat}&longitude=${VILLE.lon}` +
          "&hourly=rain,showers,precipitation,temperature_2m&past_days=14&forecast_days=4" +
          `&timezone=Europe/Paris&timeformat=unixtime&models=${VILLE.modele}`,
      ),
      fetchJson<{ last_run_initialisation_time?: number }>(CALCUL_AROME, 4000).catch(() => null),
    ]);
    if (!ville?.hourly?.time?.length) throw new Error("Open-Meteo : réponse au format inattendu");
    return {
      lu_le: luLe(),
      calcul: calcul?.last_run_initialisation_time ?? null,
      hourly: ville.hourly,
    };
  }, JOUR);

export async function loadMeteoCommune(): Promise<MeteoCommune> {
  const nonLue = (quoi: string) => (e: Error) => {
    console.error(`météo commune : ${quoi}`, e.message);
    return null;
  };
  const [prevision, sols, ville] = await Promise.all([
    lirePrevision(),
    lireSols().catch(nonLue("sols non lus")),
    lireVille().catch(nonLue("Saint-Brieuc non lu")),
  ]);
  return {
    lu_le: prevision.lu_le,
    meteo: prevision.zones,
    sols: sols?.zones ?? [],
    sols_lus_le: sols?.lu_le ?? null,
    ville,
  };
}

// Relu quatre fois par jour par le connecteur : 10 min suffisent ici.
const lireReleveMf = () =>
  cached("meteo-secours-mf", 10 * 60_000, () => fetchJson<ReleveMf>(RELEVE_MF, 8000), JOUR);

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function loadMeteoPack(now = Date.now()): Promise<MeteoPack> {
  let commune: MeteoCommune | null = null;
  let pourquoi: string;
  try {
    commune = await loadMeteoCommune();
    const age = now - Date.parse(commune.lu_le);
    // Sans sols de moins de 3 h, la page les relit elle-même (`fetchSols`).
    if (age <= SECOURS_APRES_MS) return paquetMeteo(commune, now);
    pourquoi = `dernière lecture d’Open-Meteo il y a ${Math.round(age / 3600_000)} h`;
  } catch (e) {
    pourquoi = `Open-Meteo indisponible (${message(e)})`;
  }
  try {
    const mf = secoursMeteoFrance(await lireReleveMf(), pourquoi, now);
    const sols = commune ? { zones: commune.sols, lu_le: commune.sols_lus_le } : await lireSols().catch(() => null);
    return paquetMeteo(
      { ...mf, sols: sols?.zones ?? [], sols_lus_le: sols?.lu_le ?? null, ville: null },
      now,
    );
  } catch (e) {
    console.error("météo : secours Météo-France non lu", message(e));
    // Plutôt une lecture d'Open-Meteo ancienne (datée à l'écran) que rien.
    if (commune) return paquetMeteo(commune, now);
    return { source: "open-meteo", meteo: [], sols: [] };
  }
}
