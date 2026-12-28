/**
 * Pluie réellement tombée aux pluviomètres de Météo-France, lue par le
 * connecteur Crues 22 (`get_meteo`, champ `pluie_mesuree` de chaque secteur).
 * Une heure sans mesure n'est jamais comptée comme une heure sans pluie : le
 * cumul est alors un minimum, et un poste muet reste sans valeur.
 */
import type { PluieCumul, PluieMesureePack, PluiePoste } from "./types";

/** Au-delà de 3 h, une mesure est dite ancienne (même règle que le connecteur). */
export const PLUIE_ANCIENNE_MS = 3 * 3600_000;

type Lu = Record<string, any>;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

function cumul(v: Lu | undefined): PluieCumul | null {
  const mm = num(v?.mm);
  return mm == null ? null : { mm, minimum: (num(v?.heures_manquantes) ?? 0) > 0 };
}

/** Réponse du connecteur → paquet du site ; erreur si la pluie mesurée n'y est pas lue. */
export function pluieMesureePack(r: Lu | null): PluieMesureePack {
  const etat = r?.pluie_mesuree;
  if (!etat || etat.etat === "indisponible") {
    throw new Error(typeof etat?.erreur === "string" ? etat.erreur : "pluie mesurée absente du connecteur");
  }
  const secteurs: Record<string, PluiePoste[]> = {};
  for (const s of Array.isArray(r?.secteurs) ? r.secteurs : []) {
    if (!Array.isArray(s?.pluie_mesuree)) continue;
    secteurs[String(s.id)] = s.pluie_mesuree.map((p: Lu): PluiePoste => {
      const at = Number.isFinite(Date.parse(p.jusqu_a)) ? String(p.jusqu_a) : null;
      return {
        nom: String(p.poste ?? ""),
        at,
        h1: at ? num(p.derniere_heure_mm) : null,
        h6: at ? cumul(p.dernieres_6h) : null,
        h24: at ? cumul(p.dernieres_24h) : null,
      };
    });
  }
  if (!Object.values(secteurs).some((postes) => postes.some((p) => p.at))) {
    throw new Error("aucun pluviomètre lu");
  }
  return { lu: true, luLe: typeof etat.lue_le === "string" ? etat.lue_le : null, secteurs };
}

/** L'âge est compté à l'affichage : une page restée ouverte ou une lecture gardée vieillit. */
export function pluieAncienne(p: PluiePoste, now = Date.now()) {
  return p.at != null && now - Date.parse(p.at) > PLUIE_ANCIENNE_MS;
}

/** Heure de mesure la plus récente des postes d'un secteur. */
export function derniereMesure(postes: PluiePoste[]) {
  return postes.reduce<string | null>(
    (max, p) => (p.at && (!max || Date.parse(p.at) > Date.parse(max)) ? p.at : max),
    null,
  );
}
