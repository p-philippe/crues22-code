import { STATIONS, TRONCON_CODES } from "@/lib/crues/catalog";
import { litersToM3s } from "@/lib/crues/figures";
import { tendance } from "@/lib/crues/trend";
import type {
  HistoryPoint,
  HydroSnapshot,
  LecteurMeteo,
  Observation,
  StationVigi,
  Troncon,
  VigiLevel,
} from "@/lib/crues/types";
import { rivieresConnecteur, vigilanceConnecteur, type PointBrut } from "./connecteur.server";
import { cached } from "./http";

type HubObs = {
  code_station?: string;
  date_obs?: string;
  resultat_obs?: number;
  grandeur_hydro?: string;
};

function str(v: unknown) {
  return v == null ? "" : String(v);
}

/** InfoVigiCru uses 1=vert … 4=rouge (published API stores 0–3). */
function asLevel(n: unknown): VigiLevel {
  const v = Number(n);
  if (v >= 1 && v <= 4) return (v - 1) as VigiLevel;
  if (v === 0) return 0;
  return -1;
}

function parisClock(iso: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function parisHourKey(iso: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}`;
}

type Lecture = {
  byCodeH: Map<string, HubObs[]>;
  byCodeQ: Map<string, HubObs[]>;
  /** Dernière mesure connue d'une station sans série. */
  derniere: (code: string) => HubObs | null;
  luLe: string;
  lecteur: LecteurMeteo;
};

const HEURES_LUES = 20;

/** Points du connecteur → lignes Hub'Eau, de la plus récente à la plus ancienne. */
const lignes = (code: string, pts: PointBrut[], depuis = 0): HubObs[] =>
  pts
    .filter(([t]) => t * 1000 >= depuis)
    .map(([t, v]) => ({ code_station: code, date_obs: new Date(t * 1000).toISOString().replace(".000Z", "Z"), resultat_obs: v }))
    .reverse();

/** Mesures Hub'Eau lues par le connecteur Crues 22 (relues par lui après 2 min). */
async function lectureConnecteur(remarks: string[]): Promise<Lecture> {
  const r = await rivieresConnecteur();
  const depuis = Date.now() - HEURES_LUES * 3600_000;
  const table = (series: Record<string, PointBrut[]>) =>
    new Map(Object.entries(series).map(([c, pts]) => [c, lignes(c, pts, depuis)] as const));
  if (r.non_lues?.length) remarks.push(`Hub'Eau sans réponse pour ${r.non_lues.join(", ")}`);
  return {
    byCodeH: table(r.hauteurs),
    byCodeQ: table(r.debits),
    derniere: (code) => {
      const p = r.hauteurs[code]?.at(-1) ?? r.dernieres?.[code];
      return p ? lignes(code, [p])[0]! : null;
    },
    luLe: r.lu_le,
    lecteur: "connecteur",
  };
}

function featCode(p: Record<string, unknown>) {
  return str(p.CdEntCru || p.acroentcru || p.CdEntVigiCru);
}

function featName(p: Record<string, unknown>, fallback: string) {
  return str(p.lbentcru || p.LbEntVigiCru || fallback);
}

function featLevel(p: Record<string, unknown>) {
  return asLevel(p.NivInfViCr ?? p.nivInfovi);
}

function featUpdated(p: Record<string, unknown>) {
  return str(p.dhmentcru || p.dhcentcru || p.DtHrInfoVigiCru);
}

/**
 * Tronçons du 22 : tracés et niveaux. Le flux national pèse plus de 2 Mo ; il
 * est gardé 5 minutes pour ne pas être relu à chaque lecture des hauteurs.
 */
export function vigiTroncons(): Promise<Troncon[]> {
  // Au plus 1 h de reprise : un niveau ancien ne doit pas passer pour du vert.
  return cached("vigi-troncons", 300_000, vigiTronconsUncached, 3600_000);
}

async function vigiTronconsUncached(): Promise<Troncon[]> {
  const geo = await vigilanceConnecteur();
  const wanted = new Set<string>(TRONCON_CODES);
  const out: Troncon[] = [];
  for (const f of geo.features ?? []) {
    const p = f.properties ?? {};
    const code = featCode(p);
    if (!wanted.has(code)) continue;
    out.push({
      code,
      name: featName(p, code),
      level: featLevel(p),
      updated: featUpdated(p),
      geometry: f.geometry,
    });
  }
  return out;
}

/** Tendance 3 h sur les mesures brutes (ordre décroissant en entrée). */
function trendOf(rows: HubObs[]): Pick<Observation, "trendCmH" | "trendLabel" | "trendDeltaM" | "trendWindowH"> {
  const pts = rows
    .filter((r) => r.resultat_obs != null && r.date_obs)
    .map((r) => ({ t: Date.parse(r.date_obs!), h: r.resultat_obs! / 1000 }))
    .filter((p) => Number.isFinite(p.t))
    .sort((a, b) => a.t - b.t);
  const tr = tendance(pts);
  return tr.label === "insuffisant"
    ? { trendCmH: null, trendLabel: null, trendDeltaM: null, trendWindowH: null }
    : { trendCmH: tr.cmh, trendLabel: tr.label, trendDeltaM: tr.deltaM, trendWindowH: tr.hours };
}

function historyFrom(obs: HubObs[]): { hours: string[]; series: HistoryPoint[] } {
  const buckets = new Map<string, { t: string; h: number; at: number }>();
  for (const row of obs) {
    if (row.resultat_obs == null || !row.date_obs) continue;
    const at = Date.parse(row.date_obs);
    if (!Number.isFinite(at)) continue;
    const key = parisHourKey(row.date_obs);
    const prev = buckets.get(key);
    if (!prev || at > prev.at) {
      buckets.set(key, {
        t: parisClock(row.date_obs),
        h: +(row.resultat_obs / 1000).toFixed(2),
        at,
      });
    }
  }
  const series = [...buckets.values()]
    .sort((a, b) => a.at - b.at)
    .slice(-13)
    .map(({ t, h }) => ({ t, h }));
  return { hours: series.map((s) => s.t), series };
}

async function loadHydroUncached(): Promise<HydroSnapshot> {
  const remarks: string[] = [];
  const [{ byCodeH, byCodeQ, derniere, luLe, lecteur }, troncons] = await Promise.all([
    lectureConnecteur(remarks),
    vigiTroncons().catch((e: Error) => {
      remarks.push(`vigilance InfoVigiCru non lue (${e.message})`);
      return [] as Troncon[];
    }),
  ]);
  const muettes = STATIONS.filter((s) => !byCodeH.get(s.code)?.length);
  const anciennes = new Map(
    muettes
      .map((s) => [s.code, derniere(s.code)] as const)
      .filter((e): e is readonly [string, HubObs] => e[1] != null),
  );
  const tronconByCode = new Map(troncons.map((t) => [t.code, t]));
  const observations: Record<string, Observation> = {};
  const history: Record<string, HistoryPoint[]> = {};
  const vigi: Record<string, StationVigi> = {};
  let hours: string[] = [];

  for (const st of STATIONS) {
    const rows = byCodeH.get(st.code) ?? [];
    const old = anciennes.get(st.code);
    const last = rows[0] ?? old;
    // Débit du même instant que la hauteur affichée, sinon le plus récent.
    const qs = byCodeQ.get(st.code) ?? [];
    const q = qs.find((r) => r.date_obs === last?.date_obs) ?? qs[0];
    observations[st.code] = {
      heightMm: last?.resultat_obs ?? null,
      heightM:
        last?.resultat_obs != null ? +(last.resultat_obs / 1000).toFixed(2) : null,
      date: last?.date_obs ?? null,
      discharge: rows.length ? litersToM3s(q?.resultat_obs) : null,
      ...trendOf(rows),
      // L'ancienneté se juge sur la date de la mesure (côté client, 2 h), pas
      // sur la requête qui l'a rapportée : seul un paquet en échec passe ici.
    };
    const hist = historyFrom(rows);
    history[st.code] = hist.series;
    if (hist.hours.length > hours.length) hours = hist.hours;
    // Station rattachée à aucun tronçon par Vigicrues (Binic) : pas de niveau.
    const tr = st.troncon ? tronconByCode.get(st.troncon) : undefined;
    vigi[st.code] = {
      level: tr?.level ?? -1,
      troncon: st.troncon,
      label: tr?.name ?? st.troncon ?? "hors tronçon de vigilance",
      updated: tr?.updated ?? "",
    };
  }

  // Stations à mesure récente (moins de 2 h), pas seulement « avec une valeur ».
  const now = Date.now();
  const connected = STATIONS.filter((s) => {
    const o = observations[s.code];
    return o?.heightM != null && o.date != null && now - Date.parse(o.date) <= 2 * 3600_000;
  }).length;

  return {
    observations,
    history,
    hours,
    vigi,
    troncons,
    connected,
    fetchedAt: luLe,
    lecteur,
    remarks,
    // Le connecteur resert sa dernière lecture quand Hub'Eau se tait : dite ancienne.
    ...(Date.now() - Date.parse(luLe) > 15 * 60_000 ? { stale: true } : {}),
  };
}

let lastGood: HydroSnapshot | null = null;

/**
 * 90 s de cache. Si Hub'Eau ne répond pas, la dernière lecture valide de cette
 * instance est resservie, marquée `stale`, avec son heure : l'accueil garde des
 * hauteurs datées au lieu d'une erreur.
 */
/**
 * `maxAgeMs` : relevé plus ancien attendu plutôt que servi (journal de
 * situation, 10 min). Sans lui, le dernier relevé connu (24 h au plus) est
 * servi d'emblée, daté, et relu en arrière-plan : l'accueil n'est jamais vide
 * pendant les 10 à 30 s que met Hub'Eau ; la page relit 20 s plus tard.
 */
export async function loadHydro(opts: { maxAgeMs?: number } = {}): Promise<HydroSnapshot> {
  try {
    const snap = await cached("hydro", 90_000, loadHydroUncached, undefined, opts.maxAgeMs);
    lastGood = snap;
    return snap;
  } catch (err) {
    if (lastGood) {
      const why = err instanceof Error ? err.message : "connecteur";
      return { ...lastGood, stale: true, remarks: [...(lastGood.remarks ?? []), why] };
    }
    throw err;
  }
}
