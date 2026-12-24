/**
 * Heures prévues des prochaines données, affichées à l'écran : sans elles, un
 * visiteur appuyait sur ↻ sans rien voir changer (avis du 23/12/2026). On ne
 * donne une heure que si elle est connue : relecture par la page, prochaine
 * actualisation annoncée par Vigicrues, calcul du matin de la prévision 48 h.
 */
import { clockParis, nouvellePrevisionAttendue } from "./time.ts";

/** Relecture automatique des données par la page ouverte. */
export const RELECTURE_MS = 5 * 60_000;
/** Prévision 48 h : calculée une fois par jour, relue moins souvent. */
const RELECTURE_PREVISION_MS = 30 * 60_000;

/** « aujourd’hui à 10:00 », « demain à 10:00 », « le 25 déc. à 10:00 » (heure de Paris). */
export function quandParis(d: Date, now = new Date(), lien = "à") {
  const jour = (x: Date) =>
    new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(x);
  const lendemain = new Date(`${jour(now)}T12:00:00Z`);
  lendemain.setUTCDate(lendemain.getUTCDate() + 1);
  const j =
    jour(d) === jour(now)
      ? "aujourd’hui"
      : jour(d) === jour(lendemain)
        ? "demain"
        : `le ${new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short" }).format(d)}`;
  return `${j} ${lien} ${clockParis(d)}`;
}

/**
 * Prochain bulletin Vigicrues, à l'heure limite que Vigicrues annonce lui-même
 * (« prochaine actualisation au plus tard »). null si elle n'est pas lue, ou si
 * elle date du bulletin précédent (les deux lectures n'ont pas le même âge).
 */
export function prochainBulletin(
  v: { bulletinAt: string | null; bulletinNextAt?: string | null },
  now = new Date(),
): string | null {
  const at = Date.parse(v.bulletinNextAt ?? "");
  if (!Number.isFinite(at)) return null;
  if (v.bulletinAt && at <= Date.parse(v.bulletinAt)) return null;
  // « 10h00 », comme l'heure du bulletin en cours, juste au-dessus.
  const quand = quandParis(new Date(at), now).replace(":", "h");
  return at > now.getTime()
    ? `Prochain bulletin : ${quand} au plus tard`
    : `Nouveau bulletin attendu, prévu ${quand}`;
}

/** Heure de mise en ligne habituelle du calcul du matin, lancé à 07:05 UTC (dépôt crues22-mcp-code). */
const miseEnLigne = (jourUtc: string) => new Date(`${jourUtc}T07:15:00Z`);

/** Mise en ligne attendue de la prochaine prévision 48 h ; passée si celle du jour tarde. */
function prochainCalcul(emission: string, now: Date): Date {
  const jourUtc = now.toISOString().slice(0, 10);
  const at = miseEnLigne(jourUtc);
  if (emission >= jourUtc) at.setUTCDate(at.getUTCDate() + 1);
  return at;
}

export function prochainePrevision(emission: string, now = new Date()): string {
  const at = prochainCalcul(emission, now);
  return at > now
    ? `Prochaine prévision : ${quandParis(at, now, "vers")}`
    : `Prévision du jour attendue depuis ${clockParis(at)} : la page la cherche toutes les 5 min`;
}

/**
 * Prochaine relecture de la prévision 48 h par la page : 5 min quand celle du
 * jour est attendue, sinon 30 min, sans dépasser l'heure de sa mise en ligne.
 */
export function relecturePrevision(emission: string, now = new Date()): number {
  const t = now.getTime();
  if (nouvellePrevisionAttendue(emission, now)) return t + RELECTURE_MS;
  return Math.min(t + RELECTURE_PREVISION_MS, prochainCalcul(emission, now).getTime());
}
