/**
 * Archivage horaire (/api/archive, appelé par un Schedule Vercel, voir
 * vite.config.ts) : ce que le site affiche et qu'aucune source ne garde
 * (règles et contenu : src/lib/crues/archive.mjs).
 *
 *   - écrit dans le magasin Vercel Blob PRIVÉ des avis, sous `archives/` ;
 *   - n'écrit que si quelque chose a changé, et seulement en production : un
 *     déploiement d'aperçu lit tout mais n'écrit rien ;
 *   - l'état (dernière empreinte, dernière écriture, dernier passage) est gardé
 *     dans le Runtime Cache : perdu, il coûte au plus une écriture de plus ;
 *   - sans BLOB_READ_WRITE_TOKEN (poste de développement) : `.archives-local/`.
 */
import { getCache } from "@vercel/functions";
import {
  PREFIXE,
  cheminInstantane,
  cheminPrevision,
  decision,
  instantane,
  jourDuChemin,
  moisCouverts,
  previsionAArchiver,
} from "@/lib/crues/archive.mjs";
import { loadPrevisionJ0, type PrevisionJ0Pack } from "./prevision-j0.server";
import { loadSituationJournal, type Situation } from "./situation.server";
import { loadVigilance } from "./vigilance.server";
import type { Vigilance } from "@/lib/crues/types";

type Etat = {
  empreinte?: string;
  derniereEcriture?: string;
  dernierPassage?: string;
  dernierResultat?: string;
  emission?: string;
};

const CLE_ETAT = "archive-etat";
const ETAT_TTL_S = 60 * 24 * 3600;
let etatLocal: Etat = {};

function cache() {
  try {
    return getCache({ namespace: "crues22-archive" });
  } catch {
    return null;
  }
}

export async function lireEtat(): Promise<Etat> {
  try {
    const e = (await cache()?.get(CLE_ETAT)) as Etat | null | undefined;
    if (e) etatLocal = e;
  } catch {
    /* cache indisponible : état local */
  }
  return etatLocal;
}

async function ecrireEtat(e: Etat) {
  etatLocal = e;
  try {
    await cache()?.set(CLE_ETAT, e, { ttl: ETAT_TTL_S, name: CLE_ETAT });
  } catch {
    /* idem */
  }
}

const enProduction = () => !process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production";

async function ecrire(chemin: string, contenu: unknown) {
  const json = JSON.stringify(contenu);
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    await put(chemin, json, {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    return;
  }
  if (process.env.VERCEL) throw new Error("magasin Blob non relié (BLOB_READ_WRITE_TOKEN absent)");
  const { mkdir, writeFile } = await import("node:fs/promises");
  const { dirname, join } = await import("node:path");
  const fichier = join(process.cwd(), ".archives-local", chemin.slice(PREFIXE.length));
  await mkdir(dirname(fichier), { recursive: true });
  await writeFile(fichier, json);
}

const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
const age = (iso: string | null | undefined) => Date.now() - (Date.parse(iso ?? "") || 0);

/**
 * Lectures du site, récentes : les caches servent une valeur périmée en la
 * recalculant en arrière-plan ; la nuit, sans visiteur, elle peut avoir une
 * heure. On relit alors 20 s plus tard (deux fois au plus).
 */
async function lireDonnees() {
  let v: Vigilance | null = null;
  let p: PrevisionJ0Pack | null = null;
  let s: Situation | null = null;
  for (let essai = 0; essai < 3; essai++) {
    [v, p, s] = await Promise.all([
      loadVigilance().catch(() => null),
      loadPrevisionJ0().catch(() => null),
      loadSituationJournal().catch(() => null),
    ]);
    const vieux = age(v?.lu) > 10 * 60_000 || age(p?.lu) > 35 * 60_000 || age(s?.at) > 10 * 60_000;
    if (!vieux) break;
    if (essai < 2) await attendre(20_000);
  }
  return { vigilance: v, pack: p, situation: s };
}

export type Passage = {
  production: boolean;
  essai: boolean;
  instantane: { decision: string; chemin: string | null; empreinte: string };
  prevision: { archivee: boolean; chemin: string | null };
};

/** Un passage : lit, décide, écrit (sauf essai ou aperçu). */
export async function archiver({ essai = false } = {}): Promise<Passage> {
  const now = Date.now();
  const etat = await lireEtat();
  const { vigilance, pack, situation } = await lireDonnees();
  const inst = instantane({ vigilance, pack, situation, now });
  const d = decision({ inst, etat, now });
  const ecrit = !essai && enProduction();
  const suivant: Etat = { ...etat, dernierPassage: new Date(now).toISOString() };

  let cheminInst: string | null = null;
  if (d === "ecrire") {
    cheminInst = cheminInstantane(inst.enregistreLe);
    if (ecrit) {
      await ecrire(cheminInst, inst);
      suivant.empreinte = inst.empreinte;
      suivant.derniereEcriture = inst.enregistreLe;
    }
  }

  let cheminPrev: string | null = null;
  const prevOk = previsionAArchiver(pack, etat);
  if (prevOk && pack) {
    cheminPrev = cheminPrevision(pack.emission);
    if (ecrit) {
      await ecrire(cheminPrev, { schema: 1, enregistreLe: inst.enregistreLe, prevision: pack });
      suivant.emission = `${pack.emission}|${pack.calculeLe}`;
    }
  }

  suivant.dernierResultat = d;
  if (ecrit) await ecrireEtat(suivant);
  return {
    production: enProduction(),
    essai,
    instantane: { decision: d, chemin: cheminInst, empreinte: inst.empreinte },
    prevision: { archivee: prevOk, chemin: cheminPrev },
  };
}

/** Au plus 100 fichiers par réponse (limite de taille des réponses de fonction). */
const PAGE = 100;

/**
 * Relecture de l'archive sur une période (au plus 31 jours), du plus ancien au
 * plus récent. `apres` : dernier chemin de la page précédente.
 */
export async function lireArchive(depuis: string, jusqua: string, apres: string | null) {
  const fichiers: Array<{ chemin: string; contenu: unknown }> = [];
  const chemins: string[] = [];
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { list } = await import("@vercel/blob");
    const prefixes = [
      ...moisCouverts(depuis, jusqua).map((m) => `${PREFIXE}vigilance/${m}/`),
      ...moisCouverts(depuis, jusqua).map((m) => `${PREFIXE}prevision-j0/${m.replace("/", "-")}`),
    ];
    for (const prefix of prefixes) {
      let cursor: string | undefined;
      do {
        const page = await list({ prefix, cursor, limit: 1000 });
        chemins.push(...page.blobs.map((b) => b.pathname));
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
    }
  } else {
    const { readdir } = await import("node:fs/promises");
    const { join } = await import("node:path");
    const racine = join(process.cwd(), ".archives-local");
    const noms = await readdir(racine, { recursive: true }).catch(() => [] as string[]);
    chemins.push(...noms.filter((n) => n.endsWith(".json")).map((n) => `${PREFIXE}${n}`));
  }
  const retenus = chemins
    .filter((c) => {
      const j = jourDuChemin(c);
      return j && j >= depuis && j <= jusqua;
    })
    .sort((a, b) => (jourDuChemin(a)! + a).localeCompare(jourDuChemin(b)! + b))
    .filter((c) => !apres || jourDuChemin(c)! + c > jourDuChemin(apres)! + apres);
  for (const chemin of retenus.slice(0, PAGE)) {
    fichiers.push({ chemin, contenu: await lireFichier(chemin) });
  }
  return {
    depuis,
    jusqua,
    total: retenus.length,
    fichiers,
    suite: retenus.length > PAGE ? fichiers.at(-1)!.chemin : null,
  };
}

async function lireFichier(chemin: string): Promise<unknown> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { get } = await import("@vercel/blob");
    const r = await get(chemin, { access: "private" });
    return r?.statusCode === 200 && r.stream ? await new Response(r.stream).json() : null;
  }
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  return JSON.parse(
    await readFile(join(process.cwd(), ".archives-local", chemin.slice(PREFIXE.length)), "utf8"),
  );
}
