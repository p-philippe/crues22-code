import type { Bulletin } from "@/lib/crues/types";
import { loadVigilance } from "./vigilance.server";

/** Bulletin Vigicrues lu (SPC et connecteur), jamais un texte à heure fixe. */
export async function loadBulletin(): Promise<Bulletin> {
  const v = await loadVigilance();
  return {
    text: v.text,
    bulletinAt: v.bulletinAt,
    at: v.lu,
    source: v.source || "non lu",
  };
}
