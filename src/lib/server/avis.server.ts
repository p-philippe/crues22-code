/**
 * Avis des visiteurs (bouton « Votre avis ») : enregistrés dans un magasin
 * Vercel Blob PRIVÉ, un fichier JSON par avis. Aucun mail n'est envoyé.
 *
 *   - anonyme : ni compte, ni adresse IP, ni navigateur enregistrés ; adresses
 *     e-mail et numéros de téléphone tapés dans le commentaire sont masqués ;
 *   - anti-spam : champ piège invisible, délai minimal de saisie, et au plus
 *     AVIS_PAR_HEURE avis par heure et par connexion (empreinte de l'adresse,
 *     salée par jour, gardée une heure en cache, jamais avec l'avis) ;
 *   - lecture réservée : `lireAvis` sert la synthèse hebdomadaire (route
 *     /api/avis, GET), sur requête signée par la clé privée de lecture
 *     (`scripts/lire-avis.mjs`), ou avec la clé AVIS_CLE_LECTURE si elle existe.
 *
 * Sans BLOB_READ_WRITE_TOKEN (poste de développement), les avis vont dans
 * `.avis-local/` à la racine du projet.
 */
import { createHash, createPublicKey, randomBytes, timingSafeEqual, verify } from "node:crypto";
import { getCache } from "@vercel/functions";
import { STATION_BY_CODE } from "@/lib/crues/catalog";

export const AVIS_ONGLETS = [
  "carte",
  "stations",
  "accueil",
  "rivieres",
  // Anciens onglets : gardés pour les avis envoyés par une page ouverte avant le changement.
  "journal",
  "previsions48",
  "meteo",
  "sols",
  "webcams",
  "carte3d",
] as const;
export type AvisOnglet = (typeof AVIS_ONGLETS)[number];

export type Avis = {
  id: string;
  /** Heure de réception (UTC). */
  recuLe: string;
  onglet: AvisOnglet;
  /** « oui », « non », ou null si le visiteur n'a pas répondu. */
  utile: "oui" | "non" | null;
  commentaire: string | null;
  /** Crue constatée sur le terrain (vérification des prévisions). */
  observation: {
    station: string | null;
    stationNom: string | null;
    lieu: string | null;
    jour: string;
  } | null;
  /** Contexte utile à la lecture, sans donnée personnelle. */
  contexte: { ecran: "mobile" | "ordinateur"; vigilance: number | null };
};

const COMMENTAIRE_MAX = 1000;
const LIEU_MAX = 80;
const AVIS_PAR_HEURE = 5;
/** En deçà, le formulaire a été rempli par un robot. */
const SAISIE_MIN_MS = 2500;
const PREFIXE = "avis/";

export class AvisRefuse extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Masque e-mails et numéros de téléphone : l'avis reste anonyme même si on en tape un. */
export function masquer(texte: string) {
  return texte
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[adresse masquée]")
    .replace(/(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}/g, "[numéro masqué]");
}

function texte(v: unknown, max: number) {
  if (typeof v !== "string") return null;
  const t = v
    // Caractères de contrôle (sauf tabulation et retours à la ligne) : retirés.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim()
    .slice(0, max);
  return t ? masquer(t) : null;
}

function jourParis(d = new Date()) {
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(d);
}

/**
 * Vérifie et nettoie un avis reçu. Renvoie null pour un envoi de robot (champ
 * piège rempli, saisie trop rapide) : on lui répond « merci » sans rien garder.
 */
export function lireEnvoi(corps: unknown, now = new Date()): Avis | null {
  if (!corps || typeof corps !== "object") throw new AvisRefuse("avis illisible", 400);
  const b = corps as Record<string, unknown>;
  if (typeof b.siteWeb === "string" && b.siteWeb.trim() !== "") return null;
  const ouvert = typeof b.ouvertDepuisMs === "number" ? b.ouvertDepuisMs : 0;
  if (ouvert < SAISIE_MIN_MS) return null;

  const onglet = AVIS_ONGLETS.includes(b.onglet as AvisOnglet) ? (b.onglet as AvisOnglet) : null;
  if (!onglet) throw new AvisRefuse("onglet inconnu", 400);
  const utile = b.utile === "oui" || b.utile === "non" ? b.utile : null;
  const commentaire = texte(b.commentaire, COMMENTAIRE_MAX);

  let observation: Avis["observation"] = null;
  if (b.observation && typeof b.observation === "object") {
    const o = b.observation as Record<string, unknown>;
    const station = typeof o.station === "string" && STATION_BY_CODE[o.station] ? o.station : null;
    const lieu = texte(o.lieu, LIEU_MAX);
    const aujourdhui = jourParis(now);
    const jour =
      typeof o.jour === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.jour) && o.jour <= aujourdhui
        ? o.jour
        : aujourdhui;
    if (!station && !lieu) throw new AvisRefuse("lieu de la crue manquant", 400);
    observation = {
      station,
      stationNom: station ? STATION_BY_CODE[station]!.name : null,
      lieu,
      jour,
    };
  }
  if (!utile && !commentaire && !observation) throw new AvisRefuse("avis vide", 400);

  const vig = typeof b.vigilance === "number" && b.vigilance >= -1 && b.vigilance <= 3;
  return {
    id: `${now.toISOString().replace(/[:.]/g, "-")}-${randomBytes(4).toString("hex")}`,
    recuLe: now.toISOString(),
    onglet,
    utile,
    commentaire,
    observation,
    contexte: {
      ecran: b.ecran === "mobile" ? "mobile" : "ordinateur",
      vigilance: vig ? (b.vigilance as number) : null,
    },
  };
}

/* ---------- limite de débit ---------- */

const compteurs = new Map<string, { n: number; jusqua: number }>();
/** Sans aucun secret (poste de développement) : sel tiré au démarrage. */
const SEL_LOCAL = randomBytes(16).toString("hex");

function cache() {
  try {
    return getCache({ namespace: "crues22-avis-debit" });
  } catch {
    return null;
  }
}

/**
 * Compte les avis d'une connexion sur l'heure. L'adresse n'est jamais gardée :
 * seule une empreinte salée par jour sert de clé, et elle expire en une heure.
 */
export async function limiteDebit(adresse: string, now = Date.now()) {
  // Le code est public : le sel par défaut vient d'un secret du serveur, pas d'un mot connu.
  const sel = process.env.AVIS_SEL || process.env.BLOB_READ_WRITE_TOKEN || SEL_LOCAL;
  const cle = createHash("sha256")
    .update(`${sel}|${jourParis(new Date(now))}|${adresse}`)
    .digest("hex")
    .slice(0, 32);
  let c = compteurs.get(cle);
  const rc = cache();
  if (rc) {
    try {
      const partage = (await rc.get(cle)) as { n: number; jusqua: number } | null;
      if (partage && (!c || partage.n > c.n)) c = partage;
    } catch {
      /* cache partagé indisponible : compteur local */
    }
  }
  if (!c || c.jusqua <= now) c = { n: 0, jusqua: now + 3600_000 };
  if (c.n >= AVIS_PAR_HEURE) {
    throw new AvisRefuse(
      "trop d’avis envoyés depuis cette connexion, réessayez dans une heure",
      429,
    );
  }
  c = { n: c.n + 1, jusqua: c.jusqua };
  compteurs.set(cle, c);
  try {
    await rc?.set(cle, c, { ttl: Math.ceil((c.jusqua - now) / 1000) });
  } catch {
    /* idem */
  }
}

/* ---------- stockage ---------- */

function cheminAvis(a: Avis) {
  return `${PREFIXE}${a.recuLe.slice(0, 7)}/${a.id}.json`;
}

async function dossierLocal() {
  const { join } = await import("node:path");
  return join(process.cwd(), ".avis-local");
}

export async function enregistrerAvis(a: Avis) {
  const json = JSON.stringify(a);
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    await put(cheminAvis(a), json, {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
    });
    return;
  }
  if (process.env.VERCEL) throw new AvisRefuse("enregistrement des avis indisponible", 503);
  const { mkdir, writeFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const dir = await dossierLocal();
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, `${a.id}.json`), json);
}

/** Avis reçus depuis une date (ISO), du plus ancien au plus récent. */
export async function lireAvis(depuis: string): Promise<Avis[]> {
  const out: Avis[] = [];
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { list, get } = await import("@vercel/blob");
    const mois = new Set<string>();
    for (let d = new Date(`${depuis.slice(0, 7)}-01T00:00:00Z`); d <= new Date();) {
      mois.add(d.toISOString().slice(0, 7));
      d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
    }
    for (const m of mois) {
      let cursor: string | undefined;
      do {
        const page = await list({ prefix: `${PREFIXE}${m}/`, cursor, limit: 1000 });
        for (const b of page.blobs) {
          if (b.uploadedAt.toISOString() < depuis) continue;
          const r = await get(b.pathname, { access: "private" });
          if (r?.statusCode === 200 && r.stream) {
            out.push((await new Response(r.stream).json()) as Avis);
          }
        }
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
    }
  } else {
    const { readdir, readFile } = await import("node:fs/promises");
    const { join } = await import("node:path");
    const dir = await dossierLocal();
    const noms = await readdir(dir).catch(() => [] as string[]);
    for (const n of noms) {
      const a = JSON.parse(await readFile(join(dir, n), "utf8")) as Avis;
      if (a.recuLe >= depuis) out.push(a);
    }
  }
  return out.sort((x, y) => x.recuLe.localeCompare(y.recuLe));
}

/** Compare la clé de lecture sans fuite par le temps de réponse. */
export function cleValide(fournie: string | null) {
  const attendue = process.env.AVIS_CLE_LECTURE;
  if (!attendue || !fournie) return false;
  const a = Buffer.from(fournie);
  const b = Buffer.from(attendue);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Clé PUBLIQUE de lecture (Ed25519) : elle ne permet que de vérifier une
 * signature, elle n'a rien de secret. La clé privée qui va avec est gardée
 * hors du dépôt, par la tâche de synthèse hebdomadaire.
 */
const CLE_PUBLIQUE_LECTURE = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEACj9nkoaZXlYWnhAd5B85C+ChvblhOSKwqPZ2iniIcg8=
-----END PUBLIC KEY-----`;
/** Une requête signée n'est valable que 5 minutes (pas de rejeu). */
const SIGNATURE_VALIDE_MS = 5 * 60_000;

/** Message signé par `scripts/lire-avis.mjs`. */
export function messageSigne(horodatage: string) {
  return `lecture-avis|${horodatage}`;
}

export function signatureValide(
  horodatage: string | null,
  signature: string | null,
  now = Date.now(),
) {
  if (!horodatage || !signature) return false;
  const t = Date.parse(horodatage);
  if (Number.isNaN(t) || Math.abs(now - t) > SIGNATURE_VALIDE_MS) return false;
  try {
    return verify(
      null,
      Buffer.from(messageSigne(horodatage)),
      createPublicKey(CLE_PUBLIQUE_LECTURE),
      Buffer.from(signature, "base64"),
    );
  } catch {
    return false;
  }
}
