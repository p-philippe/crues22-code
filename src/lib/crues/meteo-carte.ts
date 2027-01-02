/**
 * Carte Météo : pluie et vent prévus par commune, sur 4 jours de Paris
 * (aujourd'hui compris). Fonctions pures, testées dans meteo-carte.test.mjs.
 *
 * Sources, lues par le navigateur chez le connecteur Crues 22 :
 * - /commun/pluie-communes.json : pluie de chaque heure aux points des
 *   communes (grille d'Eau 22), lecture Open-Meteo commune aux sites, relue
 *   chaque heure ; la même que celle de la carte d'Eau 22 ;
 * - /commun/vent-communes.json : vent moyen, rafales et direction aux mêmes
 *   points, lus dans la même demande ;
 * - secours, si Open-Meteo manque ou date de plus de 3 h : /pluie-mf.json,
 *   pluie des modèles de Météo-France lue en direct (pluie seule).
 *
 * Deux cartes, au choix (bouton « Pluie / Vent ») : la pluie de chaque jour
 * ou de 4 jours, et le vent moyen le plus fort de chaque jour, classé selon
 * l'échelle de Beaufort (définie sur le vent moyen), avec la direction du vent
 * à cette heure ; la rafale la plus forte reste donnée en km/h à côté. Le vent
 * ne s'additionne pas : pas de « cumul » pour lui.
 *
 * Les valeurs de pluie sont datées à la fin de l'heure ; une heure appartient au
 * jour de Paris de son étiquette (0 h à 23 h), comme le cumul journalier
 * d'Open-Meteo et le Bulletin. Une heure sans valeur n'est jamais une heure
 * sèche : le jour qui en contient une reste sans cumul.
 */
import { AGE_MAX_SECOURS_H, type ReleveMf } from "./meteo-commune";
import { parisHourIso } from "./time";

export const CONNECTEUR = "https://crues22-mcp-git.vercel.app";
export const URL_PLUIE = `${CONNECTEUR}/commun/pluie-communes.json`;
export const URL_VENT = `${CONNECTEUR}/commun/vent-communes.json`;
export const URL_SECOURS = `${CONNECTEUR}/pluie-mf.json`;
export const URL_COMMUNES = `${CONNECTEUR}/carte/communes.json`;

/** Au-delà, la lecture d'Open-Meteo n'est plus donnée comme actuelle (comme Eau 22 et l'onglet Carte). */
export const AGE_MAX_LECTURE_H = 3;
export const JOURS = 4;

const HEURE = 3600_000;

export type CommuneMeteo = { c: string; n: string; p: [number, number] };

export type PluieCommunes = {
  lu_le: string;
  source?: string;
  time: number[];
  points: Array<[number, number]>;
  pluie: Array<Array<number | null>>;
  communes?: Record<string, number>;
};

export type VentCommunes = {
  lu_le: string;
  time: number[];
  points: Array<[number, number]>;
  vent: Array<Array<number | null>>;
  rafales: Array<Array<number | null>>;
  direction: Array<Array<number | null>>;
  communes?: Record<string, number>;
};

export type VentPoint = {
  vent: Array<number | null>;
  rafales: Array<number | null>;
  direction: Array<number | null>;
};

export type CarteMeteo = {
  source: "open-meteo" | "meteo-france-secours";
  /** Phrase de source, à afficher telle quelle. */
  luLe: string;
  /** Présent en secours : pourquoi, et calculs AROME / ARPEGE (ISO UTC). */
  secours?: { pourquoi: string; arome: string; arpege: string; aromeJusquA: string };
  /** Les 4 jours de Paris (AAAA-MM-JJ), aujourd'hui d'abord. */
  jours: string[];
  /** Étiquette de Paris de chaque heure des 4 jours (« AAAA-MM-JJTHH:00 », fin de l'heure). */
  heures: string[];
  /** Commune (code INSEE) → rang du point dans `points`, `pluie`, `parJour` et `vent`. */
  pointDe: Record<string, number>;
  /** Points de prévision [lat, lon], dans l'ordre de la lecture. */
  points: Array<[number, number]>;
  /** Pluie de chaque heure (mm), par point. */
  pluie: Array<Array<number | null>>;
  /** Cumul de chaque jour (mm), par point ; null si le jour n'est pas complet. */
  parJour: Array<Array<number | null>>;
  /** Vent par point, aux mêmes heures ; null si non lu (secours, ou lecture sans vent). */
  vent: VentPoint[] | null;
};

const cle = ([la, lo]: [number, number]) => `${la.toFixed(3)},${lo.toFixed(3)}`;

/** Rang du point de chaque commune ; erreur si un point manque à la lecture. */
function rangs(points: Array<[number, number]>, communes: CommuneMeteo[], imposes: Record<string, number> = {}) {
  const par = new Map(points.map((p, i) => [cle(p), i]));
  const out: Record<string, number> = {};
  const manquent: string[] = [];
  for (const c of communes) {
    const i = imposes[c.c] ?? par.get(cle(c.p));
    if (i == null) manquent.push(c.n);
    else out[c.c] = i;
  }
  if (manquent.length) {
    throw new Error(`point de pluie absent pour ${manquent.length} commune(s) (${manquent.slice(0, 3).join(", ")}…)`);
  }
  return out;
}

/**
 * Fenêtre des 4 jours de Paris à partir d'aujourd'hui, sur des heures datées
 * (s Unix, fin de l'heure) : rang de chaque heure retenue, étiquettes, jours.
 */
function fenetre(time: number[], now: number) {
  const aujourdhui = parisHourIso(new Date(now)).slice(0, 10);
  const etiquettes = time.map((s) => parisHourIso(new Date(s * 1000)));
  const jours: string[] = [];
  for (const e of etiquettes) {
    const j = e.slice(0, 10);
    if (j >= aujourdhui && !jours.includes(j)) jours.push(j);
  }
  // Jours manquants à la lecture : datés quand même, sans cumul.
  while (jours.length < JOURS) {
    const d = new Date(`${jours[jours.length - 1] ?? aujourdhui}T12:00:00Z`);
    if (jours.length) d.setUTCDate(d.getUTCDate() + 1);
    jours.push(d.toISOString().slice(0, 10));
  }
  jours.length = JOURS;
  const rang = etiquettes.map((e, i) => (jours.includes(e.slice(0, 10)) ? i : -1)).filter((i) => i >= 0);
  return { jours, rang, heures: rang.map((i) => etiquettes[i]) };
}

/** Rangs des heures d'un jour, de 0 h à 23 h ; null si le jour n'est pas entier à la lecture. */
function heuresDuJour(heures: string[], j: string) {
  const k = heures.map((h, i) => (h.startsWith(j) ? i : -1)).filter((i) => i >= 0);
  if (!k.length || heures[k[0]].slice(11, 13) !== "00" || heures[k[k.length - 1]].slice(11, 13) !== "23") return null;
  // Une heure sautée (hors changement d'heure, où 2 h n'existe pas) : jour incomplet.
  if (k.length < 23) return null;
  return k;
}

/** Cumul de chaque jour : toutes les heures de 0 h à 23 h présentes et lues, sinon null. */
function cumuls(heures: string[], pluie: Array<number | null>, jours: string[]) {
  return jours.map((j) => {
    const k = heuresDuJour(heures, j);
    if (!k) return null;
    let s = 0;
    for (const i of k) {
      const v = pluie[i];
      if (v == null) return null;
      s += v;
    }
    return Math.round(s * 10) / 10;
  });
}

const ageH = (iso: string, now: number) => (now - Date.parse(iso)) / HEURE;

/** Lecture Open-Meteo du connecteur → carte ; erreur si elle est trop ancienne ou incomplète. */
export function carteOpenMeteo(
  p: PluieCommunes,
  v: VentCommunes | null,
  communes: CommuneMeteo[],
  now = Date.now(),
): CarteMeteo {
  const age = ageH(p?.lu_le, now);
  if (!(age >= -0.1 && age <= AGE_MAX_LECTURE_H)) {
    throw new Error(
      Number.isFinite(age)
        ? `dernière lecture d’Open-Meteo trop ancienne (${Math.floor(age)} h)`
        : "lecture d’Open-Meteo illisible",
    );
  }
  if (!Array.isArray(p.time) || !Array.isArray(p.pluie) || p.pluie.length !== p.points?.length) {
    throw new Error("lecture d’Open-Meteo au format inattendu");
  }
  const pointDe = rangs(p.points, communes, p.communes);
  const { jours, rang, heures } = fenetre(p.time, now);
  const pluie = p.pluie.map((s) => rang.map((i) => (s[i] == null ? null : (s[i] as number) / 10)));
  let vent: VentPoint[] | null = null;
  // Le vent n'est pris que s'il est aux mêmes points et aux mêmes heures.
  if (
    v &&
    Array.isArray(v.vent) &&
    v.points?.length === p.points.length &&
    v.points.every((x, i) => cle(x) === cle(p.points[i])) &&
    v.time?.length === p.time.length &&
    v.time.every((t, i) => t === p.time[i]) &&
    ageH(v.lu_le, now) <= AGE_MAX_LECTURE_H
  ) {
    const prend = (s: Array<number | null> | undefined) => rang.map((i) => s?.[i] ?? null);
    vent = p.points.map((_, n) => ({
      vent: prend(v.vent[n]),
      rafales: prend(v.rafales?.[n]),
      direction: prend(v.direction?.[n]),
    }));
    if (vent.every((x) => x.vent.every((y) => y == null))) vent = null;
  }
  return {
    source: "open-meteo",
    luLe: p.lu_le,
    jours,
    heures,
    pointDe,
    points: p.points,
    pluie,
    parJour: pluie.map((s) => cumuls(heures, s, jours)),
    vent,
  };
}

/** Relevé Météo-France (secours) → carte, pluie seule ; erreur s'il est trop ancien ou sans les communes. */
export function carteSecours(r: ReleveMf, communes: CommuneMeteo[], pourquoi: string, now = Date.now()): CarteMeteo {
  const age = ageH(r?.calculs?.arome, now);
  if (!(age >= -1 && age <= AGE_MAX_SECOURS_H)) {
    throw new Error(`secours Météo-France ${Number.isFinite(age) ? "trop ancien" : "illisible"}`);
  }
  let pointDe: Record<string, number>;
  try {
    pointDe = rangs(r.points, communes);
  } catch {
    throw new Error("secours Météo-France sans les points des communes");
  }
  const t0 = Date.parse(r.premiere_heure) / 1000;
  const n = Math.max(0, ...r.pluie.map((s) => s.length));
  const time = Array.from({ length: n }, (_, k) => t0 + k * 3600);
  const { jours, rang, heures } = fenetre(time, now);
  const pluie = r.pluie.map((s) => rang.map((i) => (s[i] == null ? null : (s[i] as number) / 10)));
  return {
    source: "meteo-france-secours",
    luLe: r.genere_utc,
    secours: { pourquoi, arome: r.calculs.arome, arpege: r.calculs.arpege, aromeJusquA: r.arome_jusqu_a },
    jours,
    heures,
    pointDe,
    points: r.points,
    pluie,
    parJour: pluie.map((s) => cumuls(heures, s, jours)),
    vent: null,
  };
}

/** Choix de la colonne : un jour (0 à 3) ou le cumul des 4 jours (pluie seulement). */
export type Choix = number | "4j";

/** Carte affichée : la pluie (mm) ou la rafale la plus forte du jour (km/h). */
export type Mesure = "pluie" | "vent";

export type Rafale = { kmh: number; heure: string; dir: number | null };

/**
 * Plus forte valeur du jour k au point n (vent moyen ou rafales, km/h), avec
 * son heure (de Paris) et la direction du vent à cette heure ; null si le
 * vent n'est pas lu ou si une heure du jour manque (elle a pu être la plus forte).
 */
export function maxDuPoint(carte: CarteMeteo, n: number, k: number, champ: "vent" | "rafales"): Rafale | null {
  const v = carte.vent?.[n];
  const j = carte.jours[k];
  if (!v || !j) return null;
  const idx = heuresDuJour(carte.heures, j);
  if (!idx) return null;
  let best: Rafale | null = null;
  for (const i of idx) {
    const r = v[champ][i];
    if (r == null) return null;
    if (!best || r > best.kmh) best = { kmh: r, heure: carte.heures[i], dir: v.direction[i] };
  }
  return best;
}

/** Rafale la plus forte du jour k au point n (voir `maxDuPoint`). */
export const rafaleDuPoint = (carte: CarteMeteo, n: number, k: number) => maxDuPoint(carte, n, k, "rafales");

/** Vent moyen le plus fort du jour k au point n : c'est lui qui colorie la carte (voir `maxDuPoint`). */
export const ventDuPoint = (carte: CarteMeteo, n: number, k: number) => maxDuPoint(carte, n, k, "vent");

/** Rafale la plus forte du département le jour k, et sa commune. */
export function rafaleMax(carte: CarteMeteo, communes: CommuneMeteo[], k: number) {
  let max: { n: string; v: number } | null = null;
  for (const c of communes) {
    const n = carte.pointDe[c.c];
    const r = n == null ? null : rafaleDuPoint(carte, n, k);
    if (r && (!max || r.kmh > max.v)) max = { n: c.n, v: r.kmh };
  }
  return max;
}

/**
 * Valeur d'une commune : pluie du jour ou des 4 jours (mm), ou vent moyen le
 * plus fort du jour (km/h) ; null si elle n'est pas lue en entier.
 */
export function valeur(carte: CarteMeteo, code: string, choix: Choix, mesure: Mesure = "pluie"): number | null {
  if (mesure === "vent") {
    const n = carte.pointDe[code];
    return choix === "4j" || n == null ? null : (ventDuPoint(carte, n, choix)?.kmh ?? null);
  }
  const j = carte.parJour[carte.pointDe[code]];
  if (!j) return null;
  if (choix !== "4j") return j[choix] ?? null;
  if (j.some((x) => x == null)) return null;
  return Math.round((j as number[]).reduce((a, x) => a + x, 0) * 10) / 10;
}

/**
 * Moyenne des communes (chacune compte une fois, comme Eau 22), commune la plus
 * arrosée (ou ventée), et nombre de communes dans chaque tranche de couleur
 * (`parTranche`, dans l'ordre de `classes(choix, mesure)` ; `sansValeur` à
 * part) : la case du jour montre d'un coup d'œil à quoi s'attendre.
 */
export function resume(carte: CarteMeteo, communes: CommuneMeteo[], choix: Choix, mesure: Mesure = "pluie") {
  let somme = 0;
  let n = 0;
  let max: { n: string; v: number } | null = null;
  const tranches = classes(choix, mesure);
  const parTranche = tranches.map(() => 0);
  let sansValeur = 0;
  for (const c of communes) {
    const v = valeur(carte, c.c, choix, mesure);
    if (v == null) {
      sansValeur++;
      continue;
    }
    somme += v;
    n++;
    parTranche[rangTranche(v, choix, mesure)]++;
    if (!max || v > max.v) max = { n: c.n, v };
  }
  return n ? { moyenne: Math.round((somme / n) * 10) / 10, max, communes: n, parTranche, sansValeur } : null;
}

export type Classe = {
  max: number;
  label: string;
  hex: string;
  /** Vent : force de Beaufort (« 0 à 3 », « 7 ») et son nom courant. */
  force?: string;
  nom?: string;
};

/**
 * Tranches de couleur. Sur 4 jours : celles d'Eau 22 (revues le 29/12/2026).
 * Sur un jour : du « presque rien » à la très forte pluie (au-delà de 40 mm en
 * un jour, les cours d'eau bretons réagissent nettement).
 */
export const CLASSES_4J: Classe[] = [
  { max: 5, label: "moins de 5", hex: "#eef2f6" },
  { max: 15, label: "5 à 15", hex: "#c3d8ee" },
  { max: 30, label: "15 à 30", hex: "#78acdc" },
  { max: 50, label: "30 à 50", hex: "#2f6fb8" },
  { max: Infinity, label: "plus de 50", hex: "#4b1c8c" },
];
export const CLASSES_JOUR: Classe[] = [
  { max: 1, label: "moins de 1", hex: "#eef2f6" },
  { max: 5, label: "1 à 5", hex: "#c3d8ee" },
  { max: 10, label: "5 à 10", hex: "#78acdc" },
  { max: 20, label: "10 à 20", hex: "#2f6fb8" },
  { max: 40, label: "20 à 40", hex: "#1b3f86" },
  { max: Infinity, label: "plus de 40", hex: "#4b1c8c" },
];
/**
 * Vent moyen le plus fort du jour, classé selon l'échelle de Beaufort (vitesses
 * de l'Organisation météorologique mondiale, arrondies au km/h ; l'échelle est
 * définie sur le vent moyen, pas sur les rafales). Forces 0 à 3 (moins de
 * 20 km/h) regroupées. Teintes vertes puis violettes : ni le jaune, ni
 * l'orange, ni le rouge de la vigilance, que cette carte n'est pas.
 */
export const CLASSES_VENT: Classe[] = [
  { max: 20, label: "moins de 20", force: "0 à 3", nom: "calme à petite brise", hex: "#f2f5f3" },
  { max: 29, label: "20 à 28", force: "4", nom: "jolie brise", hex: "#dcefe6" },
  { max: 39, label: "29 à 38", force: "5", nom: "bonne brise", hex: "#bfe3d3" },
  { max: 50, label: "39 à 49", force: "6", nom: "vent frais", hex: "#94cfb9" },
  { max: 62, label: "50 à 61", force: "7", nom: "grand frais", hex: "#5fb39c" },
  { max: 75, label: "62 à 74", force: "8", nom: "coup de vent", hex: "#2f8f86" },
  { max: 89, label: "75 à 88", force: "9", nom: "fort coup de vent", hex: "#24687a" },
  { max: 103, label: "89 à 102", force: "10", nom: "tempête", hex: "#4f4a94" },
  { max: 118, label: "103 à 117", force: "11", nom: "violente tempête", hex: "#6a2f8e" },
  { max: Infinity, label: "118 et plus", force: "12", nom: "ouragan", hex: "#3d0b4f" },
];

/** Force de Beaufort d'un vent moyen (km/h) : « force 7 (grand frais) ». */
export function beaufortTexte(kmh: number | null) {
  if (kmh == null) return null;
  const c = CLASSES_VENT[rangTranche(kmh, 0, "vent")];
  return c.force === "0 à 3" ? `force 3 ou moins (${c.nom})` : `force ${c.force} (${c.nom})`;
}

/** Force seule, pour les cases : « F7 », « F3 ou moins ». */
export function beaufortCourt(kmh: number | null) {
  if (kmh == null) return null;
  const c = CLASSES_VENT[rangTranche(kmh, 0, "vent")];
  return c.force === "0 à 3" ? "force ≤ 3" : `force ${c.force}`;
}

export const SANS_VALEUR = "#b9c0c7";

export function classes(choix: Choix, mesure: Mesure = "pluie") {
  if (mesure === "vent") return CLASSES_VENT;
  return choix === "4j" ? CLASSES_4J : CLASSES_JOUR;
}

/** Rang de la tranche d'une valeur ; une valeur sur une borne va dans la tranche du dessus (5 mm → « 5 à 15 »). */
export function rangTranche(v: number, choix: Choix, mesure: Mesure = "pluie") {
  const t = classes(choix, mesure);
  const i = t.findIndex((c) => v < c.max);
  return i < 0 ? t.length - 1 : i;
}

/** Couleur d'une valeur ; gris si elle n'est pas lue. */
export function couleur(v: number | null, choix: Choix, mesure: Mesure = "pluie") {
  return v == null ? SANS_VALEUR : classes(choix, mesure)[rangTranche(v, choix, mesure)].hex;
}

/** Texte sombre ou clair sur une couleur de tranche (fond foncé : pluie dès la 4e tranche, vent dès la force 8). */
export function texteClair(v: number | null, choix: Choix, mesure: Mesure = "pluie") {
  return v != null && rangTranche(v, choix, mesure) >= (mesure === "vent" ? 5 : 3);
}

/**
 * Flèches du vent : une par point de prévision utilisé par au moins une
 * commune, dans le sens où va le vent à l'heure du vent moyen le plus fort du
 * jour k. Rien si le vent n'est pas lu.
 */
export function fleches(carte: CarteMeteo, k: number) {
  const out: Array<{ p: [number, number]; vers: number; kmh: number }> = [];
  for (const n of new Set(Object.values(carte.pointDe))) {
    const r = ventDuPoint(carte, n, k);
    if (!r || r.dir == null || !carte.points[n]) continue;
    out.push({ p: carte.points[n], vers: (((r.dir + 180) % 360) + 360) % 360, kmh: r.kmh });
  }
  return out;
}

const POINTS_CARDINAUX = ["nord", "nord-est", "est", "sud-est", "sud", "sud-ouest", "ouest", "nord-ouest"];

/** « d'ouest » : d'où vient le vent (degrés, 0 = nord). */
export function directionTexte(deg: number | null) {
  if (deg == null || !Number.isFinite(deg)) return null;
  const nom = POINTS_CARDINAUX[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
  return /^[eo]/.test(nom) ? `d’${nom}` : `du ${nom}`;
}

/** Rafale la plus forte de chaque jour (km/h), avec son heure et la direction du vent. */
export function rafalesParJour(carte: CarteMeteo, code: string) {
  const v = carte.vent?.[carte.pointDe[code]];
  if (!v) return null;
  return carte.jours.map((j) => {
    let best: { kmh: number; heure: string; dir: number | null } | null = null;
    carte.heures.forEach((h, i) => {
      const r = v.rafales[i];
      if (!h.startsWith(j) || r == null) return;
      if (!best || r > best.kmh) best = { kmh: r, heure: h, dir: v.direction[i] };
    });
    return best as { kmh: number; heure: string; dir: number | null } | null;
  });
}
