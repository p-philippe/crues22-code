/**
 * Prévision des crues de DEMAIN et d'APRÈS-DEMAIN, émise aujourd'hui
 * (connecteur Crues 22, `get_prevision`), pour l'onglet « Prévision 48 h ».
 *
 * Le connecteur calcule une fois par jour (`calcule_le`) : lecture gardée
 * 30 minutes (3 minutes le matin, tant que la prévision du jour n'est pas
 * arrivée), resservie jusqu'à 24 h s'il ne répond pas. Les textes
 * (méthode, évaluation, avertissements) sont repris tels que le connecteur
 * les donne. La fiche de chaque station porte aussi la prévision officielle
 * Vigicrues (`vigicrues_prevision`), qui prime.
 */
import { cached } from "./http";
import { mcp, type McpResult } from "./mcp.server";
import { STATIONS } from "@/lib/crues/catalog";
import { nouvellePrevisionAttendue } from "@/lib/crues/time";

/**
 * Débit attendu converti en hauteur à l'échelle par le connecteur (courbe de
 * tarage, jamais extrapolée) et situé par rapport aux seuils s1/s2/s3.
 */
export type Hauteur = {
  /** Hauteur (m), ou null quand le débit sort de la courbe connue. */
  m: number | null;
  /** Débit au-delà du plus fort couple connu : seulement « au moins tant ». */
  auMoins: number | null;
  /** Débit sous le plus faible couple connu : seulement « moins de tant ». */
  moinsDe: number | null;
  /** s1 | s2 | s3 | sous_s1 | sous_s2 | au_moins_s2… | indetermine | null */
  seuil: string | null;
  motif: string | null;
};

export type Echeance = {
  jour: string;
  probabilite: number;
  classe: string;
  debitMedian: number;
  debitHaut: number;
  /** Absente des calculs antérieurs au 17/12/2026 ou sans courbe de tarage. */
  hauteur: { mediane: Hauteur | null; haute: Hauteur | null } | null;
  facteurs: string[];
};

export type VigiSerie = {
  unite: string;
  max: { date: string; valeur: number; fourchette: [number | null, number | null] } | null;
  haute: { date: string; valeur: number } | null;
  points: Array<{
    date: string;
    basse: number | null;
    centrale: number | null;
    haute: number | null;
  }>;
};

/** Prévision officielle Vigicrues de la station, telle que le connecteur la rend. */
export type VigiPrevision = {
  /** prevision_en_cours | prevision_echue | aucune_prevision_en_cours | station_sans_prevision | indisponible */
  statut: string;
  libelle: string;
  produiteLe: string | null;
  commentaire: string | null;
  horizon: { debut: string; fin: string; heures_restantes: number } | null;
  hauteur: VigiSerie | null;
  debit: VigiSerie | null;
  url: string | null;
};

export type StationJ0 = {
  code: string;
  nom: string;
  coursEau: string;
  disponible: boolean;
  motif?: string;
  q99: number | null;
  debits: Array<{ date: string; q: number | null; origine: string }>;
  pluieTombee: { veille: number | null; c10: number | null; c30: number | null };
  sols: number | null;
  solsDu: string | null;
  pluieCompletee: string[];
  /** Pluie prévue (mm), cumuls 06 h → 06 h : hier, aujourd'hui, demain, après-demain. */
  pluie: Record<string, number | null>;
  demain: Echeance | null;
  apresDemain: Echeance | null;
  /** Prévision officielle Vigicrues ; null si le connecteur ne l'a pas rendue. */
  vigicrues: VigiPrevision | null;
};

export type MerJour = {
  jour: string;
  indiceMaree: number;
  pressionMin: number | null;
  ventMer: number | null;
  surcote: number | null;
};

export type EstuaireJour = {
  jour: string;
  disponible: boolean;
  riviereProba: number | null;
  riviereRel: number | null;
  facteurs: string[];
  niveau: string;
};

export type Estuaire = {
  nom: string;
  communes: string[];
  amont: string[];
  demain: EstuaireJour;
  apresDemain: EstuaireJour;
};

export type PrevisionJ0Pack = {
  calculeLe: string | null;
  lu: string;
  emission: string;
  jours: { hier: string; aujourdhui: string; demain: string; apres_demain: string };
  releveAncien: string | null;
  methode: { entrees: string; modele: string; estuaires: string };
  mer: { demain: MerJour; apresDemain: MerJour };
  evaluation: {
    periode: [string, string];
    stations: number;
    debuts: number;
    protocole: string;
    annonces: { demain: number; apres_demain: number; seuil: number };
    faussesAlertes: { demain: number; apres_demain: number };
    lecture: string;
    apport: Array<{ echeance: string; jeu: string; score: number }>;
  };
  avertissements: string[];
  sources: string[];
  stations: StationJ0[];
  manquantes: string[];
  estuaires: Estuaire[];
};

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

function hauteur(h: McpResult | undefined): Hauteur | null {
  if (!h) return null;
  return {
    m: num(h.m),
    auMoins: num(h.superieure_a_m),
    moinsDe: num(h.inferieure_a_m),
    seuil: typeof h.seuil_atteint === "string" ? h.seuil_atteint : null,
    motif: h.motif ?? null,
  };
}

function echeance(e: McpResult | undefined): Echeance | null {
  if (!e) return null;
  const h = e.hauteur_attendue;
  return {
    jour: e.jour,
    probabilite: num(e.probabilite_depassement_q99) ?? 0,
    classe: e.classe ?? "",
    debitMedian: num(e.debit_max_median_m3s) ?? 0,
    debitHaut: num(e.debit_max_haut_m3s) ?? 0,
    hauteur: h ? { mediane: hauteur(h.mediane), haute: hauteur(h.haute) } : null,
    facteurs: e.facteurs_reunis ?? [],
  };
}

function serie(b: McpResult | undefined): VigiSerie | null {
  if (!b) return null;
  return {
    unite: b.unite ?? "",
    max: b.maximum_prevu ?? null,
    haute: b.maximum_fourchette_haute ?? null,
    points: (b.points ?? []).map((p: McpResult) => ({
      date: p.date,
      basse: num(p.basse),
      centrale: num(p.centrale),
      haute: num(p.haute),
    })),
  };
}

function vigicrues(v: McpResult | undefined): VigiPrevision | null {
  if (!v?.statut) return null;
  return {
    statut: v.statut,
    libelle: v.libelle ?? "",
    produiteLe: v.produite_le ?? null,
    commentaire: v.commentaire_spc ?? null,
    horizon: v.horizon ?? null,
    hauteur: serie(v.hauteur_m),
    debit: serie(v.debit_m3s),
    url: v.code ? `https://www.vigicrues.gouv.fr/station/${v.code}` : null,
  };
}

function station(code: string, r: McpResult): StationJ0 {
  const si = r.situation ?? {};
  return {
    code,
    nom: r.nom ?? code,
    coursEau: r.cours_eau ?? "",
    disponible: r.disponible !== false,
    motif: r.motif,
    q99: num(r.q99_m3s),
    debits: (si.debits ?? []).map((d: McpResult) => ({
      date: d.date,
      q: num(d.q_max_m3s),
      origine: d.origine ?? "",
    })),
    pluieTombee: {
      veille: num(si.pluie_tombee_mm?.veille_observee_d_2),
      c10: num(si.pluie_tombee_mm?.cumul_10j),
      c30: num(si.pluie_tombee_mm?.cumul_30j),
    },
    sols: num(si.humidite_sols_m3m3),
    solsDu: si.humidite_sols_du ?? null,
    pluieCompletee: si.pluie_completee_par_la_prevision ?? [],
    pluie: r.pluie_prevue_mm ?? {},
    demain: echeance(r.demain),
    apresDemain: echeance(r.apres_demain),
    vigicrues: vigicrues(r.vigicrues_prevision),
  };
}

function merJour(m: McpResult | undefined): MerJour {
  return {
    jour: m?.jour ?? "",
    indiceMaree: num(m?.indice_maree) ?? 0,
    pressionMin: num(m?.pression_min_hpa),
    ventMer: num(m?.vent_mer_kmh),
    surcote: num(m?.surcote_approchee_cm),
  };
}

function estuaireJour(e: McpResult | undefined): EstuaireJour {
  return {
    jour: e?.jour ?? "",
    disponible: e?.disponible !== false && !!e,
    riviereProba: num(e?.riviere_probabilite_max),
    riviereRel: num(e?.riviere_debit_median_sur_q99),
    facteurs: e?.facteurs ?? [],
    niveau: e?.niveau ?? "non calculé",
  };
}

async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>) {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]!);
      }
    }),
  );
  return out;
}

async function read(): Promise<PrevisionJ0Pack> {
  const resume = await mcp("get_prevision", {});
  const raws = await pool(STATIONS, 6, async (s) => {
    try {
      return { code: s.code, r: await mcp("get_prevision", { code: s.code }) };
    } catch {
      return { code: s.code, r: null };
    }
  });
  const ok = raws.filter((x): x is { code: string; r: McpResult } => !!x.r);
  const ev = resume.evaluation ?? {};
  return {
    calculeLe: resume.calcule_le ?? null,
    lu: new Date().toISOString(),
    emission: resume.emission,
    jours: resume.jours,
    releveAncien: resume.releve_ancien ?? null,
    methode: resume.methode ?? { entrees: "", modele: "", estuaires: "" },
    mer: { demain: merJour(resume.mer?.demain), apresDemain: merJour(resume.mer?.apres_demain) },
    evaluation: {
      periode: ev.periode_test ?? ["", ""],
      stations: num(ev.stations) ?? 0,
      debuts: num(ev.debuts_de_crue) ?? 0,
      protocole: ev.protocole ?? "",
      annonces: {
        demain: num(ev.debuts_de_crue_annonces?.demain) ?? 0,
        apres_demain: num(ev.debuts_de_crue_annonces?.apres_demain) ?? 0,
        seuil: num(ev.debuts_de_crue_annonces?.seuil_probabilite) ?? 0.3,
      },
      faussesAlertes: {
        demain: num(ev.fausses_alertes_jours_par_station_an?.demain) ?? 0,
        apres_demain: num(ev.fausses_alertes_jours_par_station_an?.apres_demain) ?? 0,
      },
      lecture: ev.lecture ?? "",
      apport: (ev.apport_des_parametres ?? []).map((a: McpResult) => ({
        echeance: a.echeance,
        jeu: a.jeu,
        score: num(a.score_debut_de_crue) ?? 0,
      })),
    },
    avertissements: resume.avertissements ?? [],
    sources: resume.sources ?? [],
    stations: ok.map((x) => station(x.code, x.r)),
    manquantes: raws.filter((x) => !x.r).map((x) => x.code),
    estuaires: (resume.estuaires ?? []).map((e: McpResult) => ({
      nom: e.nom,
      communes: e.communes ?? [],
      amont: e.stations_amont ?? [],
      demain: estuaireJour(e.demain),
      apresDemain: estuaireJour(e.apres_demain),
    })),
  };
}

/**
 * Stations dont la prévision officielle Vigicrues n'a pas été lue (Vigicrues
 * muet, connecteur sans réponse, station absente de la lecture).
 */
export function vigicruesNonLues(pack: PrevisionJ0Pack): number {
  const lues = pack.stations.filter((s) => s.vigicrues && s.vigicrues.statut !== "indisponible");
  return STATIONS.length - lues.length;
}

const KEY = "prevision-j0-v2";
const DAY_MS = 24 * 3600_000;

/**
 * Lecture gardée 30 minutes quand Vigicrues a répondu pour toutes les stations.
 * S'il en manque une seule, relue dès 3 minutes : une coupure de Vigicrues de
 * quelques secondes laissait « Prévisions officielles Vigicrues non lues »
 * affiché près d'une heure (18/12/2026), et c'est en crue que Vigicrues sature.
 * Les anciennes prévisions ne sont pas reprises à la place : une prévision
 * officielle a pu commencer entre-temps.
 *
 * Le matin, tant que la prévision lue est celle de la veille, elle est relue
 * dès 3 minutes et le visiteur attend cette lecture : le 22/12/2026, calculée à
 * 08 h 12, elle n'était toujours pas sur le site à 08 h 30.
 */
export async function loadPrevisionJ0(): Promise<PrevisionJ0Pack> {
  const pack = await cached(KEY, 1800_000, read, DAY_MS);
  if (nouvellePrevisionAttendue(pack.emission)) {
    return cached(KEY, 180_000, read, DAY_MS, 180_000);
  }
  if (vigicruesNonLues(pack) === 0) return pack;
  return cached(KEY, 180_000, read, DAY_MS);
}
