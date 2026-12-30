import { STATIONS } from "@/lib/crues/catalog";
import type { ForecastPoint, LecteurMeteo, PrevisionsPack, StationForecast } from "@/lib/crues/types";
import { duConnecteur, previsionsConnecteur } from "./connecteur.server";
import { fetchJson } from "./http";

/**
 * Simulations Vigicrues des stations « habituellement prévues » du 22, lues par
 * le connecteur Crues 22 ; s'il ne répond pas, lues ici station par station. Les flux nationaux
 * (`services/1/Previsions.json`, `services/previsions.json`) ne répondent plus
 * (404, redirection HTML) : il n'y a donc plus de compte national.
 *
 * `Prevs: []` = station lue, rien de publié. Une station en échec n'est pas
 * comptée comme lue ; si aucune ne l'est, `lu: false` (et les zéros ne veulent
 * rien dire).
 */
const PREVI = "https://www.vigicrues.gouv.fr/services/previsions.json/index.php";

type Simul = {
  DtProdSimul?: string | unknown[];
  Prevs?: Array<Record<string, unknown>>;
};

function num(v: unknown) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Champ dont le nom contient tous ces mots (casse ignorée) : DtHrPrev, ResMoyPrev… */
function field(row: Record<string, unknown>, ...words: string[]) {
  const e = Object.entries(row).find(([k]) => words.every((w) => k.toLowerCase().includes(w)));
  return e ? e[1] : null;
}

export function parseSimul(simul: Simul | undefined): StationForecast {
  const points: ForecastPoint[] = [];
  for (const row of simul?.Prevs ?? []) {
    const t = field(row, "dt");
    const moy = num(field(row, "moy"));
    if (typeof t !== "string" || moy == null) continue;
    points.push({ t, moy, min: num(field(row, "min")) ?? moy, max: num(field(row, "max")) ?? moy });
  }
  points.sort((a, b) => a.t.localeCompare(b.t));
  const produced = typeof simul?.DtProdSimul === "string" ? simul.DtProdSimul : undefined;
  return { points, produced };
}

/** Forme de Vigicrues, à partir de la lecture du connecteur. */
type LireStation = (code: string) => Promise<{ Simul?: Simul }>;

async function duConnecteurParStation(): Promise<LireStation> {
  const { stations } = await previsionsConnecteur();
  return async (code) => {
    const s = stations[code];
    if (!s || s.statut === "indisponible") throw new Error(s?.erreur ?? "prévision non lue");
    return {
      Simul: {
        DtProdSimul: s.produite_le ?? [],
        Prevs: (s.points ?? []).map(([DtPrev, ResMinPrev, ResMoyPrev, ResMaxPrev]) => ({ DtPrev, ResMinPrev, ResMoyPrev, ResMaxPrev })),
      },
    };
  };
}

/** Secours, lecture directe. Une station ; un échec (délai, 5xx) est réessayé une fois après 1 s. */
async function fetchSimul(code: string) {
  const url = `${PREVI}?CdStationHydro=${code}&GrdSerie=H&FormatSortie=simple`;
  try {
    return await fetchJson<{ Simul?: Simul }>(url, 10000);
  } catch {
    await new Promise((r) => setTimeout(r, 1000));
    return fetchJson<{ Simul?: Simul }>(url, 10000);
  }
}

export async function loadPrevisions(): Promise<PrevisionsPack> {
  const codes = STATIONS.filter((s) => s.predicted).map((s) => s.code);
  const errors: string[] = [];
  let lues = 0;
  const stations: Record<string, StationForecast> = {};
  let lecteur: LecteurMeteo = "connecteur";
  const lireStation = await duConnecteur<LireStation>("prévisions Vigicrues", duConnecteurParStation, async () => {
    lecteur = "direct";
    return fetchSimul;
  });
  const readOne = async (code: string) => {
    try {
      const raw = await lireStation(code);
      if (!raw?.Simul) throw new Error("réponse de forme inconnue");
      lues += 1;
      const f = parseSimul(raw.Simul);
      // Hauteurs en mètres : une valeur au-delà de 15 m est une erreur d'unité.
      if (f.points.some((p) => Math.abs(p.max) > 15)) throw new Error("valeurs hors échelle");
      if (f.points.length) stations[code] = f;
    } catch (e) {
      errors.push(`${code} : ${e instanceof Error ? e.message : "échec"}`);
    }
  };
  // Trois à la fois : en rafale de 11, Vigicrues laisse expirer une partie des réponses.
  const queue = [...codes];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let code = queue.shift(); code; code = queue.shift()) await readOne(code);
    }),
  );
  const lu = lues > 0;
  return {
    lu,
    ...(errors.length
      ? { error: `${lu ? `${errors.length} station(s) prévue(s) non lue(s)` : "simulations Vigicrues non lues"} (${errors.slice(0, 3).join(" ; ")})` }
      : {}),
    published: Object.keys(stations).length,
    attendues: codes.length,
    lues,
    lecteur,
    stations,
  };
}
