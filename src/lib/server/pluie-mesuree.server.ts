/**
 * Pluie réellement tombée aux pluviomètres de Météo-France, lue par le
 * connecteur Crues 22 (`get_meteo`). Séparée du paquet Open-Meteo : si l'un ne
 * répond pas, l'autre reste affiché. Une mesure par heure, gardée 5 minutes ;
 * au-delà de 15 minutes, on attend la relecture plutôt que de resservir
 * l'ancienne, qui ne sert plus que de repli (3 h au plus, datée à l'écran).
 */
import { pluieMesureePack } from "@/lib/crues/pluie-mesuree";
import type { PluieMesureePack } from "@/lib/crues/types";
import { cached } from "./http";
import { mcp } from "./mcp.server";

export function loadPluieMesuree(): Promise<PluieMesureePack> {
  return cached(
    "pluie-mesuree",
    5 * 60_000,
    async () => pluieMesureePack(await mcp("get_meteo")),
    3 * 3600_000,
    15 * 60_000,
  );
}
