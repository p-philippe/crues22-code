/**
 * Onglet Sols : humidité du sol de chaque commune, d'après l'indice SWI du
 * modèle SIM2 de Météo-France (carrés de 8 km), lu et publié par le connecteur
 * Crues 22 (/commun/sols-communes.json). Fonctions pures, testées dans
 * sols-carte.test.ts.
 *
 * SWI : 0 = sol sec pour les plantes, 1 = sol plein (capacité au champ),
 * au-delà = sol gorgé, l'eau en trop s'écoule vers les rivières et la nappe.
 * Valeur d'une journée passée (la veille au mieux) : pas une prévision.
 *
 * Repère « forte pluie sur sol plein » : SWI du dernier jour publié ≥ 1 et au
 * moins 15 mm de pluie prévue sur une journée, aujourd'hui, demain ou
 * après-demain (même règle que « pluie sur sol plein » du Bulletin). Seuil de 1 vérifié sur SIM2 de 1958 à 2026 : 84 % des 80 crues
 * connues des stations (les trois plus hautes de chacune) avaient un SWI ≥ 1
 * la veille, contre 21 % des jours de décembre à février.
 */
import { valeur, type CarteMeteo, type CommuneMeteo } from "./meteo-carte";
import type { SolSecteur } from "./types";

export const URL_SOLS = "https://crues22-mcp-git.vercel.app/commun/sols-communes.json";

/** SWI à partir duquel le sol est « plein » (capacité au champ). */
export const SOL_PLEIN = 1;
/** Pluie d'une journée (mm) qui, sur un sol plein, fait monter vite les rivières (règle du Bulletin). */
export const PLUIE_FORTE_MM = 15;
/** Jours de pluie prévue regardés pour le repère : aujourd'hui, demain, après-demain. */
export const JOURS_REPERE = 3;
/** Au-delà, la valeur publiée est dite en retard (jours entre le dernier jour publié et aujourd'hui). */
export const RETARD_JOURS = 2;

export type SolsCommunes = {
  lu_le: string;
  publie_le: string | null;
  jusqua: string;
  source: string;
  page?: string;
  jours: string[];
  carres: Array<[number, number, number, number]>;
  swi: Array<Array<number | null>>;
  pluie: Array<Array<number | null>>;
  communes: Record<string, number>;
};

/** Vérifie la lecture du connecteur ; erreur si elle est incomplète. */
export function verifierSols(s: SolsCommunes, communes: CommuneMeteo[]): SolsCommunes {
  if (!s || !Array.isArray(s.jours) || !s.jours.length || !Array.isArray(s.swi) || s.swi.length !== s.carres?.length) {
    throw new Error("humidité des sols au format inattendu");
  }
  const manquent = communes.filter((c) => s.communes?.[c.c] == null || !s.swi[s.communes[c.c]]);
  if (manquent.length) {
    throw new Error(`carré absent pour ${manquent.length} commune(s) (${manquent.slice(0, 3).map((c) => c.n).join(", ")}…)`);
  }
  return s;
}

/** Choix de la colonne : un rang dans `jours` (0 = le plus ancien). */
export function choixParDefaut(s: SolsCommunes) {
  const n = s.jours.length;
  // Dans l'ordre du temps : quatre semaines avant (ou le plus ancien publié), une semaine avant, dernier jour.
  return [n - 29, n - 8, n - 1].filter((k, i, a) => k >= 0 && a.indexOf(k) === i);
}

export function swi(s: SolsCommunes, code: string, k: number): number | null {
  const v = s.swi[s.communes[code]]?.[k];
  return v == null ? null : v;
}

/** Dernier SWI publié d'une commune, avec son jour (un carré peut manquer le dernier jour). */
export function dernier(s: SolsCommunes, code: string): { k: number; v: number } | null {
  const serie = s.swi[s.communes[code]] ?? [];
  for (let k = serie.length - 1; k >= 0; k--) if (serie[k] != null) return { k, v: serie[k] as number };
  return null;
}

export type Classe = { min: number; label: string; mot: string; hex: string };

/**
 * Tranches de couleur, de la plus sèche à la plus gorgée. Repères sur SIM2 de
 * 1958 à 2026 aux carrés du département, de décembre à février : moitié des
 * jours sous 0,91, un sur cinq au-dessus de 1, un sur vingt-cinq au-dessus de 1,1.
 */
export const CLASSES: Classe[] = [
  { min: -Infinity, label: "moins de 0,5", mot: "sec", hex: "#c9a46c" },
  { min: 0.5, label: "0,5 à 0,7", mot: "assez sec", hex: "#efe3c2" },
  { min: 0.7, label: "0,7 à 0,9", mot: "humide", hex: "#b7d3ea" },
  { min: 0.9, label: "0,9 à 1", mot: "très humide", hex: "#6a9fd2" },
  { min: 1, label: "1 à 1,1", mot: "plein", hex: "#2a56a3" },
  { min: 1.1, label: "plus de 1,1", mot: "gorgé d’eau", hex: "#4b1c8c" },
];
export const SANS_VALEUR = "#b9c0c7";

/** Rang de la tranche ; une valeur sur une borne va dans la tranche du dessus (1 → « plein »). */
export function rangTranche(v: number) {
  let i = 0;
  while (i + 1 < CLASSES.length && v >= CLASSES[i + 1].min) i++;
  return i;
}

export function couleur(v: number | null) {
  return v == null ? SANS_VALEUR : CLASSES[rangTranche(v)].hex;
}

export function mot(v: number | null) {
  return v == null ? "non lu" : CLASSES[rangTranche(v)].mot;
}

/** Nombre de communes par tranche et commune la plus humide, pour un jour. */
export function resume(s: SolsCommunes, communes: CommuneMeteo[], k: number) {
  const parTranche = CLASSES.map(() => 0);
  let sansValeur = 0;
  let somme = 0;
  let n = 0;
  let max: { n: string; v: number } | null = null;
  for (const c of communes) {
    const v = swi(s, c.c, k);
    if (v == null) {
      sansValeur++;
      continue;
    }
    parTranche[rangTranche(v)]++;
    somme += v;
    n++;
    if (!max || v > max.v) max = { n: c.n, v };
  }
  return n ? { moyenne: somme / n, max, parTranche, sansValeur, pleines: parTranche.slice(4).reduce((a, x) => a + x, 0) } : null;
}

export type Repere = { c: string; n: string; swi: number; jour: string; k: number; mm: number };

/**
 * Communes au sol plein (dernier SWI publié ≥ 1) où au moins 15 mm sont prévus
 * sur une journée d'ici après-demain ; la journée la plus arrosée est donnée.
 * Une journée de pluie non lue n'est pas comptée comme sèche : elle est ignorée.
 */
export function reperes(s: SolsCommunes, carte: CarteMeteo, communes: CommuneMeteo[]): Repere[] {
  const out: Repere[] = [];
  for (const c of communes) {
    const d = dernier(s, c.c);
    if (!d || d.v < SOL_PLEIN) continue;
    let best: { k: number; mm: number } | null = null;
    for (let k = 0; k < Math.min(JOURS_REPERE, carte.jours.length); k++) {
      const mm = valeur(carte, c.c, k);
      if (mm != null && (!best || mm > best.mm)) best = { k, mm };
    }
    if (best && best.mm >= PLUIE_FORTE_MM) out.push({ c: c.c, n: c.n, swi: d.v, jour: carte.jours[best.k], k: best.k, mm: best.mm });
  }
  return out.sort((a, b) => b.mm - a.mm || b.swi - a.swi);
}

/** Jours entre le dernier jour publié et aujourd'hui (AAAA-MM-JJ de Paris). */
export function retardJours(jusqua: string, aujourdhui: string) {
  return Math.round((Date.parse(`${aujourdhui}T12:00:00Z`) - Date.parse(`${jusqua}T12:00:00Z`)) / 86400_000);
}

/** « 1,02 » */
export function indiceTexte(v: number | null) {
  return v == null ? "n.d." : v.toFixed(2).replace(".", ",");
}

/**
 * « Sols face à la saison » (Eau 22, chaque commune) et « Sols face aux
 * hivers » (Ruissellement 22, Saint-Brieuc), repris par le connecteur avec
 * leur date. Autres questions que l'indice du jour : ne pas les mélanger.
 */
export const URL_SOLS_COMPARAISONS = "https://crues22-mcp-git.vercel.app/commun/sols-comparaisons.json";

export type Saison = { valeur: number; normale: number; rang: string };
export type SolsComparaisons = {
  lu_le: string;
  face_a_la_saison: { nom: string; erreur?: string; donnees_au?: string; provisoire_apres?: string; carte?: string; communes?: Record<string, Saison> };
  face_aux_hivers: {
    nom: string;
    erreur?: string;
    lieu?: string;
    code_insee?: string;
    valeur?: number;
    etat?: string;
    mesures_jusqu_au?: string;
    pluie_comptee_jusqu_a?: string;
    avertissement?: string;
    carte?: string;
  };
};

/** Le rang d'Eau 22 en mots : place parmi les mêmes jours des années passées. */
export function rangTexte(rang: string) {
  switch (rang) {
    case "très bas":
      return "plus sec que 9 années sur 10 à cette saison";
    case "bas":
      return "plus sec que 7 années sur 10 à cette saison";
    case "haut":
      return "plus humide que 7 années sur 10 à cette saison";
    case "très haut":
      return "plus humide que 9 années sur 10 à cette saison";
    case "normal":
      return "habituel pour la saison";
    default:
      return rang;
  }
}

/**
 * Eau 22 prend-il un autre carré que cette carte pour la commune ? Sa moyenne
 * sur 30 jours diffère alors de celle de nos 30 jours (à 0,02 près).
 */
export function autreCarre(s: SolsCommunes, code: string, saison: Saison) {
  const v = (s.swi[s.communes[code]] ?? []).filter((x): x is number => x != null);
  if (v.length < s.jours.length - 1) return false;
  return Math.abs(v.reduce((a, x) => a + x, 0) / v.length - saison.valeur) > 0.02;
}

/** Ville de chaque secteur météo (les mêmes que `get_meteo` du connecteur). */
export const VILLES_SECTEURS: Record<string, string> = {
  "st-brieuc": "22278",
  lannion: "22113",
  guingamp: "22070",
  loudeac: "22136",
  dinan: "22050",
};

/** Plus vieux, l'indice ne dit plus l'état du sol (même limite dans le connecteur). */
const AGE_MAX_JOURS = 7;

/** Dernier indice publié à la ville de chaque secteur : Bulletin et couche « Sols » de la Carte. */
export function solsSecteurs(s: SolsCommunes, aujourdhui: string): SolSecteur[] {
  return Object.entries(VILLES_SECTEURS).map(([id, code]) => {
    const d = dernier(s, code);
    const jour = d ? s.jours[d.k] : null;
    return { id, v: d && jour && retardJours(jour, aujourdhui) <= AGE_MAX_JOURS ? d.v : null, jour };
  });
}

/** « 28 décembre », « samedi 28 décembre » (jour AAAA-MM-JJ). */
export function jourSol(jour: string, semaine = false) {
  return new Intl.DateTimeFormat("fr-FR", { ...(semaine ? { weekday: "long" } : {}), day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(`${jour}T12:00:00Z`),
  );
}
