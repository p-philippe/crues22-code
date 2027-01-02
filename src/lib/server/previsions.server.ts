import { STATIONS } from "@/lib/crues/catalog";
import type { ForecastPoint, LecteurMeteo, PrevisionsPack, StationForecast } from "@/lib/crues/types";
import { previsionsConnecteur } from "./connecteur.server";

/**
 * Simulations Vigicrues des stations « habituellement prévues » du 22, lues par
 * le connecteur Crues 22.
 *
 * `Prevs: []` = station lue, rien de publié. Une station en échec n'est pas
 * comptée comme lue ; si aucune ne l'est, `lu: false` (et les zéros ne veulent
 * rien dire).
 */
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

export async function loadPrevisions(): Promise<PrevisionsPack> {
  const codes = STATIONS.filter((s) => s.predicted).map((s) => s.code);
  const errors: string[] = [];
  const nonLues: string[] = [];
  let lues = 0;
  const stations: Record<string, StationForecast> = {};
  const lecteur: LecteurMeteo = "connecteur";
  const lireStation: LireStation = await duConnecteurParStation().catch((e: Error) => async () => {
    throw e;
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
      nonLues.push(code);
      errors.push(`${code} : ${e instanceof Error ? e.message : "échec"}`);
    }
  };
  await Promise.all(codes.map(readOne));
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
    nonLues,
  };
}
