/**
 * Pluie et vent : la lecture horaire du connecteur Crues 22
 * (/commun/meteo.json), la même pour Crues 22, Ruissellement 22, Eau 22 et les
 * outils du connecteur (Open-Meteo). Ce site ne lit pas Open-Meteo lui-même.
 *
 * Secours des pages (carte, onglet Météo, bulletin) : si la lecture du connecteur
 * manque ou a plus de 3 h, la pluie prévue vient de Météo-France (AROME puis
 * ARPEGE), relevé publié par le connecteur (/pluie-mf.json), avec sa source et
 * l'heure de ses calculs.
 * Sols : l'indice de Météo-France (SIM2) publié par le connecteur, le même que
 * dans l'onglet Sols ; non lu, il reste vide.
 * /api/meteo-commun redonne la lecture commune, sans ce secours.
 */
import {
  lectureCommuneValable,
  paquetMeteo,
  secoursMeteoFrance,
  type MeteoCommune,
  type ReleveMf,
} from "@/lib/crues/meteo-commune";
import { solsSecteurs, URL_SOLS, type SolsCommunes } from "@/lib/crues/sols-carte";
import { parisParts } from "@/lib/crues/time";
import type { MeteoPack, SolSecteur } from "@/lib/crues/types";
import { cached, fetchJson } from "./http";

/** Lecture commune du connecteur Crues 22. */
const COMMUNE = process.env.CRUES22_METEO ?? "https://crues22-mcp-git.vercel.app/commun/meteo.json";
/** Relevé du secours Météo-France, publié par le connecteur Crues 22. */
const RELEVE_MF =
  process.env.CRUES22_PLUIE_MF ?? "https://crues22-mcp-git.vercel.app/pluie-mf.json";
/** Au-delà, la dernière lecture d'Open-Meteo cède la place au secours. */
const SECOURS_APRES_MS = 3 * 3600_000;
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const JOUR = 24 * 3600_000;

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
  return { ...(await lireConnecteur()), lecteur: "connecteur" };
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
    pourquoi = `lecture d’Open-Meteo du connecteur indisponible (${message(e)})`;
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
