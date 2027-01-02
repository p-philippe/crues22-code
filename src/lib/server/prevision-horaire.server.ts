/**
 * Prévision EXPÉRIMENTALE heure par heure du site Crues 22, montrée là où
 * Vigicrues ne publie aucune prévision (connecteur Crues 22,
 * `get_prevision_horaire`, calculée à l'appel). Lecture gardée 15 min, comme
 * le calcul du connecteur ; resservie 6 h au plus s'il ne répond pas, avec son
 * heure. Ce n'est pas une prévision Vigicrues : la carte et la fiche le disent.
 */
import { cached } from "./http";
import { mcp } from "./mcp.server";
import { parseModel } from "@/lib/crues/prevision-experimentale";
import type { ModelPack } from "@/lib/crues/types";

export function loadPrevisionHoraire(): Promise<ModelPack> {
  return cached(
    "prevision-horaire",
    15 * 60_000,
    // Calcul à l'appel : 7 jours de hauteurs Hub'Eau, plus long que les autres lectures quand Hub'Eau est lent.
    async () => parseModel(await mcp("get_prevision_horaire", { avec_points: true, avec_stations_vigicrues: true }, 50_000)),
    6 * 3600_000,
  );
}
