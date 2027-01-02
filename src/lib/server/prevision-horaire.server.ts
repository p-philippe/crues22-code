/**
 * Prévision EXPÉRIMENTALE heure par heure du site Crues 22. C'est le connecteur
 * qui décide à quelles stations la montrer : là où Vigicrues ne publie rien
 * (connecteur Crues 22,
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
    // Nouveau nom : les anciennes lectures contenaient les 27 stations sans tri.
    "prevision-horaire-2",
    15 * 60_000,
    // Calcul à l'appel : 7 jours de hauteurs Hub'Eau, plus long que les autres lectures quand Hub'Eau est lent.
    async () => parseModel(await mcp("get_prevision_horaire", { avec_points: true }, 50_000)),
    6 * 3600_000,
  );
}
