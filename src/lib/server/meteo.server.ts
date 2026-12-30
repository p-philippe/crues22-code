/**
 * Pluie et vent : la lecture horaire du connecteur Crues 22
 * (/commun/meteo.json), la même pour Crues 22, Ruissellement 22, Eau 22 et les
 * outils du connecteur. Open-Meteo, choix automatique des modèles : AROME, puis
 * ARPEGE (Météo-France), puis des modèles plus larges.
 *
 * Si le connecteur ne répond pas, ou si sa lecture a plus de 2 h, ce site lit
 * Open-Meteo lui-même, avec les mêmes réglages.
 *
 * Secours des pages (carte, onglet Météo, bulletin) : si Open-Meteo ne répond
 * pas ou que sa dernière lecture a plus de 3 h, la pluie prévue vient de
 * Météo-France en direct (AROME puis ARPEGE), relevé publié par le connecteur
 * (/pluie-mf.json), avec sa source et l'heure de ses calculs.
 * Sols : l'indice de Météo-France (SIM2) publié par le connecteur, le même que
 * dans l'onglet Sols ; non lu, il reste vide.
 * /api/meteo-commun redonne la lecture commune, sans ce secours.
 */
import { METEO_ZONES, OPEN_METEO } from "@/lib/crues/catalog";
import {
  depuisRelecture,
  lectureCommuneValable,
  paquetMeteo,
  secoursMeteoFrance,
  type MeteoCommune,
  type MeteoVille,
  type OmUnix,
  type ReleveMf,
} from "@/lib/crues/meteo-commune";
import { solsSecteurs, URL_SOLS, type SolsCommunes } from "@/lib/crues/sols-carte";
import { parisParts } from "@/lib/crues/time";
import type { MeteoPack, SolSecteur } from "@/lib/crues/types";
import { cached, fetchJson } from "./http";

/** Lecture commune du connecteur Crues 22. */
const COMMUNE = process.env.CRUES22_METEO ?? "https://crues22-mcp-git.vercel.app/commun/meteo.json";
/** Au-delà, la lecture du connecteur est tenue pour en panne : ce site lit Open-Meteo. */
const COMMUNE_AGE_MAX_MS = 2 * 3600_000;
/** Saint-Brieuc pour Ruissellement 22 : le point du secteur. */
const VILLE = METEO_ZONES[0];
/** Relevé du secours Météo-France, publié par le connecteur Crues 22. */
const RELEVE_MF =
  process.env.CRUES22_PLUIE_MF ?? "https://crues22-mcp-git.vercel.app/pluie-mf.json";
/** Au-delà, la dernière lecture d'Open-Meteo cède la place au secours. */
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

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const JOUR = 24 * 3600_000;
const luLe = () => new Date().toISOString();

// Secours : deux lectures gardées à part : l'échec de l'une ne fait pas perdre les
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

/** Indice des sols de Météo-France, lu par le connecteur : une fois par jour, 10 min de cache suffisent. */
const lireSols = async (now: number): Promise<SolSecteur[]> => {
  try {
    const s = await cached("sols-indice", 10 * 60_000, () => fetchJson<SolsCommunes>(URL_SOLS, 20_000), JOUR);
    return solsSecteurs(s, parisParts(new Date(now)).date);
  } catch (e) {
    console.error("sols : connecteur non lu", message(e));
    return [];
  }
};

const lireVille = () =>
  cached("meteo-commune-ville", depuisRelecture(), async (): Promise<MeteoVille> => {
    const [ville, calcul] = await Promise.all([
      // 14 jours passés : Ruissellement 22 y prend les jours que Météo-France n'a pas encore publiés.
      fetchOm<OmUnix>(
        `${OPEN_METEO}?latitude=${VILLE.lat}&longitude=${VILLE.lon}` +
          "&hourly=rain,showers,precipitation,temperature_2m&past_days=14&forecast_days=4" +
          `&timezone=Europe/Paris&timeformat=unixtime`,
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

/** Lecture du connecteur, gardée 2 min ; après 5 min, la nouvelle est attendue. */
const lireConnecteur = () =>
  cached(
    "meteo-connecteur",
    120_000,
    async (): Promise<MeteoCommune> => {
      const c = await fetchJson<MeteoCommune>(COMMUNE, 20_000);
      if (!lectureCommuneValable(c)) throw new Error("connecteur : lecture commune au format inattendu");
      return c;
    },
    JOUR,
    300_000,
  );

export async function loadMeteoCommune(): Promise<MeteoCommune> {
  try {
    const c = await lireConnecteur();
    if (Date.now() - Date.parse(c.lu_le) < COMMUNE_AGE_MAX_MS) return { ...c, lecteur: "connecteur" };
    console.error("météo commune : lecture du connecteur trop ancienne", c.lu_le);
  } catch (e) {
    console.error("météo commune : connecteur non lu", message(e));
  }
  return lireOpenMeteo();
}

/** Secours : ce site lit Open-Meteo lui-même. */
async function lireOpenMeteo(): Promise<MeteoCommune> {
  const nonLue = (quoi: string) => (e: Error) => {
    console.error(`météo commune : ${quoi}`, e.message);
    return null;
  };
  const [prevision, ville] = await Promise.all([
    lirePrevision(),
    lireVille().catch(nonLue("Saint-Brieuc non lu")),
  ]);
  return {
    lecteur: "direct",
    lu_le: prevision.lu_le,
    meteo: prevision.zones,
    ville,
  };
}

// Relu quatre fois par jour par le connecteur : 10 min suffisent ici.
const lireReleveMf = () =>
  cached("meteo-secours-mf", 10 * 60_000, () => fetchJson<ReleveMf>(RELEVE_MF, 8000), JOUR);

export async function loadMeteoPack(now = Date.now()): Promise<MeteoPack> {
  const indices = lireSols(now);
  let commune: MeteoCommune | null = null;
  let pourquoi: string;
  try {
    commune = await loadMeteoCommune();
    const age = now - Date.parse(commune.lu_le);
    if (age <= SECOURS_APRES_MS) return paquetMeteo(commune, now, await indices);
    pourquoi = `dernière lecture d’Open-Meteo il y a ${Math.round(age / 3600_000)} h`;
  } catch (e) {
    pourquoi = `Open-Meteo indisponible (${message(e)})`;
  }
  try {
    const mf = secoursMeteoFrance(await lireReleveMf(), pourquoi, now);
    return paquetMeteo({ ...mf, ville: null }, now, await indices);
  } catch (e) {
    console.error("météo : secours Météo-France non lu", message(e));
    // Plutôt une lecture d'Open-Meteo ancienne (datée à l'écran) que rien.
    if (commune) return paquetMeteo(commune, now, await indices);
    return { source: "open-meteo", meteo: [], sols: await indices };
  }
}
