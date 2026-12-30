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
import { duConnecteur, rivieresConnecteur, vigilanceConnecteur, type PointBrut } from "./connecteur.server";
import { cached, fetchJson } from "./http";

type HubObs = {
  code_station?: string;
  date_obs?: string;
  resultat_obs?: number;
  grandeur_hydro?: string;
};

type HubPage = {
  data?: HubObs[];
  next?: string | null;
};

type VigiFeat = {
  properties?: Record<string, unknown>;
  geometry?: { type: string; coordinates: unknown };
};

const HUBEAU =
  "https://hubeau.eaufrance.fr/api/v2/hydrometrie/observations_tr";
const VIGI_GEO =
  "https://www.vigicrues.gouv.fr/services/1/InfoVigiCru.geojson/";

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
  derniere: (code: string) => Promise<HubObs | null>;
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

/** Mêmes mesures, lues par le connecteur Crues 22 (relues par lui après 2 min). */
async function lectureConnecteur(remarks: string[]): Promise<Lecture> {
  const r = await rivieresConnecteur();
  const depuis = Date.now() - HEURES_LUES * 3600_000;
  const table = (series: Record<string, PointBrut[]>) =>
    new Map(Object.entries(series).map(([c, pts]) => [c, lignes(c, pts, depuis)] as const));
  if (r.non_lues?.length) remarks.push(`Hub'Eau sans réponse pour ${r.non_lues.join(", ")}`);
  return {
    byCodeH: table(r.hauteurs),
    byCodeQ: table(r.debits),
    derniere: async (code) => {
      const p = r.hauteurs[code]?.at(-1) ?? r.dernieres?.[code];
      return p ? lignes(code, [p])[0]! : null;
    },
    luLe: r.lu_le,
    lecteur: "connecteur",
  };
}

/**
 * Secours, lecture directe. Hauteurs (H) et débits (Q) des 20 dernières heures. Une requête pour les
 * 27 stations met 10 à 40 s à revenir et finissait coupée (erreur 502) : par
 * paquets de 4 stations en parallèle, une dizaine de secondes, et un paquet en
 * échec ne prive que ses stations.
 */
async function hubObservations(remarks: string[]): Promise<Lecture> {
  const since = new Date(Date.now() - HEURES_LUES * 3600_000)
    .toISOString()
    .replace(/\.\d{3}Z$/, "");
  const byCodeH = new Map<string, HubObs[]>();
  const byCodeQ = new Map<string, HubObs[]>();
  const codes = STATIONS.map((s) => s.code);
  const packs: string[][] = [];
  for (let i = 0; i < codes.length; i += 4) packs.push(codes.slice(i, i + 4));

  // Débit : même fenêtre que la hauteur. Avec 3 h seulement, une station muette
  // depuis plus de 3 h gardait sa hauteur mais perdait son débit (Camel, 5 déc.).
  const sinceQ = since;

  async function pull(grandeur: "H" | "Q", pack: string[], dest: Map<string, HubObs[]>) {
    const url =
      `${HUBEAU}?code_entite=${pack.join(",")}&grandeur_hydro=${grandeur}` +
      `&size=5000&sort=desc&date_debut_obs=${encodeURIComponent(grandeur === "H" ? since : sinceQ)}` +
      `&fields=code_station,date_obs,resultat_obs`;
    const page: HubPage = await fetchJson<HubPage>(url, 20000);
    for (const row of page.data ?? []) {
      const code = row.code_station;
      if (!code) continue;
      const list = dest.get(code) ?? [];
      list.push(row);
      dest.set(code, list);
    }
  }

  const results = await Promise.allSettled([
    ...packs.map((p) =>
      pull("H", p, byCodeH).catch((e: Error) => {
        remarks.push(`Hub'Eau sans réponse pour ${p.join(", ")} (${e.message})`);
        throw e;
      }),
    ),
    ...packs.map((p) => pull("Q", p, byCodeQ).catch(() => {})),
  ]);
  if (results.slice(0, packs.length).every((r) => r.status === "rejected")) {
    throw new Error("Hub'Eau ne répond pas");
  }
  return { byCodeH, byCodeQ, derniere: lastKnown, luLe: new Date().toISOString(), lecteur: "direct" };
}

/** Dernière mesure connue d'une station sans série (paquet en échec, ou muette depuis 20 h), datée. */
async function lastKnown(code: string): Promise<HubObs | null> {
  const d = await fetchJson<HubPage>(
    `${HUBEAU}?code_entite=${code}&grandeur_hydro=H&size=1&sort=desc&fields=code_station,date_obs,resultat_obs`,
    12000,
  ).catch(() => null);
  return d?.data?.[0] ?? null;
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
  return cached("vigi-troncons", 300_000, vigiTronconsUncached);
}

async function vigiTronconsUncached(): Promise<Troncon[]> {
  const geo = await duConnecteur<{ features?: VigiFeat[] }>("vigilance", vigilanceConnecteur, () =>
    fetchJson(VIGI_GEO, 18000),
  );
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
    duConnecteur("rivières", () => lectureConnecteur(remarks), () => hubObservations(remarks)),
    vigiTroncons().catch((e: Error) => {
      remarks.push(`vigilance InfoVigiCru non lue (${e.message})`);
      return [] as Troncon[];
    }),
  ]);
  const muettes = STATIONS.filter((s) => !byCodeH.get(s.code)?.length);
  const anciennes = new Map(
    (await Promise.all(muettes.map(async (s) => [s.code, await derniere(s.code)] as const))).filter(
      (e): e is readonly [string, HubObs] => e[1] != null,
    ),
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
      const why = err instanceof Error ? err.message : "Hub'Eau";
      return { ...lastGood, stale: true, remarks: [...(lastGood.remarks ?? []), why] };
    }
    throw err;
  }
}
