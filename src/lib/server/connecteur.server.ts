/**
 * Lectures communes du connecteur Crues 22 (/commun/*.json) : une seule lecture
 * des sources pour les sites et pour les outils du connecteur, donc les mêmes
 * chiffres partout. Si une lecture manque ou est trop ancienne, l'appelant
 * interroge la source lui-même.
 */
import { fetchJson } from "./http";

const COMMUN = process.env.CRUES22_COMMUN ?? "https://crues22-mcp-git.vercel.app/commun";

type Datee = { lu_le: string };

async function lire<T extends Datee>(quoi: string, ageMaxMs: number, timeoutMs = 18_000): Promise<T> {
  const r = await fetchJson<T>(`${COMMUN}/${quoi}.json`, timeoutMs);
  if (!(Date.now() - Date.parse(r?.lu_le) < ageMaxMs)) throw new Error(`connecteur : lecture « ${quoi} » trop ancienne`);
  return r;
}

/** Lecture du connecteur, sinon lecture directe de la source. */
export async function duConnecteur<T>(quoi: string, lireConnecteur: () => Promise<T>, direct: () => Promise<T>): Promise<T> {
  try {
    return await lireConnecteur();
  } catch (e) {
    console.error(`connecteur : ${quoi} non repris, lecture directe`, e instanceof Error ? e.message : e);
    return direct();
  }
}

/** [secondes Unix, mm ou l/s], ordre chronologique. */
export type PointBrut = [number, number];

export type RivieresCommunes = Datee & {
  hauteurs_heures: number;
  debits_heures: number;
  hauteurs: Record<string, PointBrut[]>;
  debits: Record<string, PointBrut[]>;
  dernieres: Record<string, PointBrut>;
  non_lues: string[];
};

export async function rivieresConnecteur(): Promise<RivieresCommunes> {
  const r = await lire<RivieresCommunes>("rivieres", 15 * 60_000);
  if (!r.hauteurs || !r.debits || !Object.keys(r.hauteurs).length) throw new Error("connecteur : rivières au format inattendu");
  return r;
}

export type VigilanceCommune = Datee & {
  features: Array<{ properties?: Record<string, unknown>; geometry?: { type: string; coordinates: unknown } }>;
};

export async function vigilanceConnecteur(): Promise<VigilanceCommune> {
  const r = await lire<VigilanceCommune>("vigilance", 15 * 60_000);
  if (!r.features?.length) throw new Error("connecteur : vigilance sans tronçon");
  return r;
}

/** Prévision Vigicrues d'une station : points [date, basse, centrale, haute], en m. */
export type PrevisionCommune = {
  statut: string;
  erreur?: string;
  produite_le?: string | null;
  commentaire?: string | null;
  points?: Array<[string, number | null, number | null, number | null]>;
};
export type PrevisionsCommunes = Datee & { stations: Record<string, PrevisionCommune> };

export async function previsionsConnecteur(): Promise<PrevisionsCommunes> {
  const r = await lire<PrevisionsCommunes>("previsions", 45 * 60_000);
  if (!r.stations) throw new Error("connecteur : prévisions au format inattendu");
  return r;
}

export type MareesCommunes = Datee & {
  source: string;
  erreurs?: string[];
  ports: Record<
    string,
    {
      nom: string;
      deduit_de?: string;
      extrema: Array<{ type: "pleine_mer" | "basse_mer"; a: string; hauteur_m: number; cote_m_ngf: number; coefficient?: number }>;
    }
  >;
};

/** Marées lues sur api-maree.fr par le connecteur (son secours, le modèle recalé, n'est pas repris : ce site a le même). */
export async function mareesConnecteur(): Promise<MareesCommunes> {
  const r = await lire<MareesCommunes>("marees", 40 * 3600_000);
  if (r.source !== "api-maree.fr" || !Object.keys(r.ports ?? {}).length) throw new Error("connecteur : marées d’api-maree.fr non lues");
  return r;
}

export type BulletinCommun = {
  erreur?: string;
  publie_le_texte?: string;
  prochain_texte?: string | null;
  niveau_max?: string | null;
  commentaire?: string;
  troncons?: Array<{ troncon: string; libelle: string; commentaire: string }>;
};

/** Texte d'un bulletin Vigicrues (local ou national) lu par le connecteur, au format de `parseBulletinPage`. */
export async function bulletinConnecteur(lequel: "local" | "national") {
  const b = (await lire<Datee & Record<"local" | "national", BulletinCommun>>("bulletins", 30 * 60_000))[lequel];
  if (!b?.commentaire || !b.publie_le_texte) throw new Error(`connecteur : bulletin ${lequel} non lu${b?.erreur ? ` (${b.erreur})` : ""}`);
  return {
    error: null,
    comment: b.commentaire,
    published: b.publie_le_texte,
    nextUpdate: b.prochain_texte ?? null,
    maxLabel: b.niveau_max ?? null,
    troncons: (b.troncons ?? []).map((t) => ({ code: t.troncon, name: t.libelle, comment: t.commentaire })),
  };
}
