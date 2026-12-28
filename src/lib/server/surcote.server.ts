/**
 * Surcote du modèle du Shom à chaque pleine mer à venir, lue par le connecteur
 * Crues 22 (`get_marees`, champ `modele_shom`) : surcote du modèle (pression et
 * vent compris) et niveau d'eau total au-dessus du niveau moyen. La surcote
 * barométrique du connecteur l'accompagne comme contrôle, sans jamais s'y
 * ajouter. Gardée 30 minutes (un run du Shom par jour).
 */
import type { SurcotePack, SurcotePleineMer } from "@/lib/crues/types";
import { cached } from "./http";
import { mcp, type McpResult } from "./mcp.server";

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown) => (typeof v === "string" && v ? v : null);

export function surcotePack(r: McpResult): SurcotePack {
  const etat = r?.modele_shom ?? {};
  const ports = (Array.isArray(r?.ports) ? r.ports : []).map((p: McpResult) => ({
    id: String(p.id ?? ""),
    name: String(p.nom ?? p.id ?? ""),
    lieu: str(p.point_shom?.lieu),
    pms: (Array.isArray(p.pleines_mers_a_venir) ? p.pleines_mers_a_venir : [])
      .map(
        (pm: McpResult): SurcotePleineMer => ({
          t: String(pm.a ?? ""),
          shomCm: num(pm.modele_shom?.surcote_cm),
          totalM: num(pm.modele_shom?.niveau_total_m),
          picT: str(pm.modele_shom?.pic_a),
          baroCm: num(pm.surcote_barometrique_cm),
          hpa: num(pm.pression_hpa),
        }),
      )
      .filter((pm: SurcotePleineMer) => pm.t),
  }));
  const lu = ports.some((p: { pms: SurcotePleineMer[] }) => p.pms.some((pm) => pm.shomCm != null));
  return {
    lu,
    luLe: str(etat.lu_le),
    ...(etat.etat === "indisponible" ? { error: `modèle du Shom non lu (${str(etat.erreur) ?? "source muette"})` } : {}),
    ...(etat.etat === "partiel" && str(etat.avertissement) ? { avertissement: str(etat.avertissement)! } : {}),
    ...(!lu && etat.etat !== "indisponible" ? { error: "modèle du Shom sans valeur pour les pleines mers à venir" } : {}),
    ports,
  };
}

export function loadSurcote(): Promise<SurcotePack> {
  return cached("surcote-shom", 30 * 60_000, async () => surcotePack(await mcp("get_marees")), 6 * 3600_000);
}
