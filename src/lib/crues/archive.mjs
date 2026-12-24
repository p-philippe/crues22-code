/**
 * Archive de ce que le site affiche et qu'aucune source ne garde : vigilance
 * par tronçon, phrase du SPC, APIC et Vigicrues Flash, prévisions officielles
 * Vigicrues, prévision expérimentale du jour, bulletin Crues 22. Les hauteurs
 * n'y sont pas : Hydroportail les archive.
 *
 * Fonctions pures, testées dans archive.test.mjs ; l'écriture est dans
 * src/lib/server/archive.server.ts.
 *
 * Le stockage Vercel Blob gratuit compte 2 000 écritures par mois, avis des
 * visiteurs compris, et se coupe 30 jours au-delà. On n'écrit donc qu'en cas
 * de changement de ce qui compte (empreinte), au plus une fois par passage
 * horaire, et la prévision expérimentale une fois par émission.
 */
import { createHash } from "node:crypto";

export const PREFIXE = "archives/";
/** Deux écritures de l'instantané sont espacées d'au moins 40 min (passages horaires à ± 15 min). */
export const INTERVALLE_MIN_MS = 40 * 60_000;

/** JSON aux clés triées : même contenu, même empreinte. */
function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object") {
    return `{${Object.keys(v)
      .sort()
      .filter((k) => v[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stable(v[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v ?? null);
}

export const empreinteDe = (v) => createHash("sha256").update(stable(v)).digest("hex").slice(0, 16);

/** Carte APIC ou Flash : ce qui compte (l'échéance avance toute seule à chaque carte). */
function carte(c) {
  if (!c) return null;
  return {
    count: c.count ?? null,
    detail: (c.detail ?? []).map((d) => ({ code: d.code, niveau: d.niveau })),
  };
}

/** Prévision Vigicrues d'une station : sans le libellé ni le décompte des heures restantes. */
function previsionSignificative(p) {
  if (!p) return null;
  return {
    statut: p.statut,
    produiteLe: p.produiteLe ?? null,
    commentaire: p.commentaire ?? null,
    hauteur: p.hauteur ?? null,
    debit: p.debit ?? null,
  };
}

/** Stations dont la prévision officielle a un contenu (les « sans prévision » ne sont pas gardées). */
function previsionsVigicrues(pack) {
  const out = {};
  for (const s of pack?.stations ?? []) {
    if (!s.vigicrues || s.vigicrues.statut === "station_sans_prevision") continue;
    out[s.code] = s.vigicrues;
  }
  return out;
}

/**
 * Instantané de l'heure : ce que le site affiche, tel quel (avec ses dates de
 * lecture), et l'empreinte de ce qui compte.
 */
export function instantane({ vigilance, pack, situation, now }) {
  const vigicrues = previsionsVigicrues(pack);
  const significatif = {
    vigilance: vigilance
      ? {
          bulletinAt: vigilance.bulletinAt ?? null,
          maxLevel: vigilance.maxLevel,
          text: vigilance.text,
          troncons: (vigilance.troncons ?? []).map((t) => [t.code, t.level]),
          apic: carte(vigilance.apic),
          flash: carte(vigilance.flash),
        }
      : null,
    vigicrues: Object.fromEntries(
      Object.entries(vigicrues).map(([code, p]) => [code, previsionSignificative(p)]),
    ),
  };
  return {
    schema: 1,
    enregistreLe: new Date(now).toISOString(),
    empreinte: empreinteDe(significatif),
    vigilance: vigilance ?? null,
    previsionsVigicrues: vigicrues,
    bulletinSite: situation
      ? {
          at: situation.at ?? null,
          etat: situation.etat ?? null,
          titre: situation.titre ?? null,
          text: situation.text ?? null,
        }
      : null,
  };
}

/**
 * Faut-il écrire l'instantané ? « ecrire » s'il a changé et que la dernière
 * écriture date d'au moins INTERVALLE_MIN_MS ; « trop-tot » sinon (le passage
 * suivant l'écrira) ; « inchange » s'il n'a pas changé. Sans aucune donnée
 * lue (vigilance absente), rien n'est écrit.
 */
export function decision({ inst, etat, now }) {
  if (!inst.vigilance) return "sans-donnees";
  if (etat?.empreinte === inst.empreinte) return "inchange";
  const derniere = Date.parse(etat?.derniereEcriture ?? "");
  if (Number.isFinite(derniere) && now - derniere < INTERVALLE_MIN_MS) return "trop-tot";
  return "ecrire";
}

/** La prévision expérimentale est gardée une fois par émission (chaque matin). */
export function previsionAArchiver(pack, etat) {
  if (!pack?.emission || !pack.calculeLe) return false;
  return etat?.emission !== `${pack.emission}|${pack.calculeLe}`;
}

/** archives/vigilance/2026/12/20/1507Z.json */
export function cheminInstantane(iso) {
  const [j, h] = iso.split("T");
  const [a, m, d] = j.split("-");
  return `${PREFIXE}vigilance/${a}/${m}/${d}/${h.slice(0, 2)}${h.slice(3, 5)}Z.json`;
}

/** archives/prevision-j0/2026-12-20.json */
export function cheminPrevision(emission) {
  return `${PREFIXE}prevision-j0/${emission}.json`;
}

/**
 * Mois (AAAA/MM) couverts par une période, pour lister l'archive mois par mois.
 */
export function moisCouverts(depuis, jusqua) {
  const out = [];
  let d = new Date(`${depuis.slice(0, 7)}-01T00:00:00Z`);
  const fin = new Date(`${jusqua.slice(0, 7)}-01T00:00:00Z`);
  while (d <= fin) {
    out.push(`${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
    d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  }
  return out;
}

/** Date (AAAA-MM-JJ) d'un chemin d'archive, pour le filtrer sur une période. */
export function jourDuChemin(chemin) {
  const v = chemin.match(/vigilance\/(\d{4})\/(\d{2})\/(\d{2})\//);
  if (v) return `${v[1]}-${v[2]}-${v[3]}`;
  return chemin.match(/prevision-j0\/(\d{4}-\d{2}-\d{2})\.json$/)?.[1] ?? null;
}
