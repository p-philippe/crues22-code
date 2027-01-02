/**
 * Bulletin Crues 22 (onglet « Bulletin », /api/situation) : briques lues par
 * les mêmes chargeurs que le reste du site, rédigées par `composeBulletin`
 * (src/lib/crues/bulletin.mjs), qui n'écrit rien qui ne soit dans les briques.
 *
 *   - maintenant : vigilance Vigicrues (connecteur), bulletin du SPC, APIC et
 *     Flash, 27 stations Hub'Eau (hauteur de moins de 2 h, tendance sur 3 h,
 *     écart à S1), prévisions Vigicrues ;
 *   - 72 h : pluie journalière prévue et humidité du sol par secteur
 *     (Open-Meteo), pleines mers et coefficient (api-maree.fr par le connecteur ;
 *     à défaut Open-Meteo Marine recalé), surcote prévue par le Shom (connecteur ; à défaut, estimée
 *     par la pression), rafales et direction du vent à chaque pleine mer.
 */
import { METEO_ZONES, STATIONS } from "@/lib/crues/catalog";
import { firstRef, formatAge, inverseBarometerCm, isFresh, obsAgeMs, onshore } from "@/lib/crues/client";
import { COMMUNES_SUBMERSION, PPR_SUBMERSION, composeBulletin, enjeuxRequests, signalerInconnu } from "@/lib/crues/bulletin.mjs";
import { shomSurges, surgeNear, type SurgeAtHigh } from "@/lib/crues/surge";
import { coeffNear } from "@/lib/crues/tide-coeff";
import { parisParts } from "@/lib/crues/time";
import type { HydroSnapshot, MeteoPack, PrevisionsPack, Station, TidePack, Vigilance } from "@/lib/crues/types";
import { loadTides } from "./coefficient.server";
import { cached } from "./http";
import { loadHydro } from "./hydro.server";
import { jourSol, mot } from "@/lib/crues/sols-carte";
import { loadMeteoPack } from "./meteo.server";
import { mcp, type McpResult } from "./mcp.server";
import { loadPrevisions } from "./previsions.server";
import { loadBulletins, loadVigilance, type Bulletins } from "./vigilance.server";

/** Stations de veille (feuille de route §4). */
const VEILLE = new Set([
  "J151301001", // Saudraie (Gouët)
  "J172172001", // Trieux
  "J181301001", // Leff
  "J223302001", // Léguer
  "J202301001", // Jaudy
  "J131301001", // Andel (Gouessant)
  "J110301001", // Arguenon
  "J802231003", // Oust
  "J813301001", // Lié
]);

const HOUR = 3_600_000;

/** ISO → heure locale de Paris au format Open-Meteo (« 2026-11-30T21:00 »). */
function parisHour(iso: string) {
  const p = parisParts(new Date(iso));
  return `${p.date}T${String(p.hour).padStart(2, "0")}:00`;
}

/** Libellé court de la crue qui fixe S1 : « crue du 19/02/2026 ». */
function s1Label(st: Station, s1: number | null) {
  const f = st.floods.find((x) => s1 != null && Math.abs(x.height - s1) < 0.005);
  const date = f?.label.match(/\d{2}\/\d{2}\/\d{4}/)?.[0];
  return date ? `crue du ${date}` : null;
}

function stationsBrick(snap: HydroSnapshot | null, prev: PrevisionsPack | null, nowMs: number) {
  return STATIONS.map((st) => {
    const o = snap?.observations[st.code];
    const fresh = isFresh(o, nowMs);
    const age = obsAgeMs(o?.date, nowMs);
    const s1 = firstRef(st);
    const fc = prev?.stations[st.code]?.points ?? [];
    const peak = fc.filter((p) => Date.parse(p.t) > nowMs).reduce<(typeof fc)[number] | null>((a, p) => (!a || p.max > a.max ? p : a), null);
    return {
      code: st.code,
      name: st.name,
      river: st.river,
      veille: VEILLE.has(st.code),
      heightM: fresh ? (o?.heightM ?? null) : null,
      observedAt: o?.date ?? null,
      cmh: fresh ? (o?.trendCmH ?? null) : null,
      s1,
      /** false : pas de S1 publié, `s1` porte S2 (premier repère). */
      s1Publie: st.s1 != null,
      s1Label: s1Label(st, s1),
      age: fresh ? null : age == null ? "non reçue à cette lecture" : `depuis ${formatAge(age)}`,
      forecastMax: peak ? { h: peak.max, t: new Date(peak.t).toISOString() } : null,
    };
  });
}

function zonesBrick(meteo: MeteoPack | null, nowMs: number) {
  if (!meteo?.meteo.length) return [];
  const today = parisParts(new Date(nowMs)).date;
  const sols = new Map(
    meteo.sols.map((s) => [s.id, s.v == null || !s.jour ? null : { v: s.v, mot: mot(s.v), jour: jourSol(s.jour) }]),
  );
  return meteo.meteo.map((m) => {
    const zone = METEO_ZONES.find((z) => z.id === m.id);
    const days = m.daily.time
      .map((date, i) => ({ date, mm: m.daily.precipitation_sum[i] ?? null }))
      .filter((d) => d.date >= today)
      .slice(0, 3);
    return { id: m.id, name: m.name, rivers: [...(zone?.rivers ?? [])], sol: sols.get(m.id) ?? null, days };
  });
}

/** Conditions météo à une heure donnée sur les secteurs côtiers : pression la plus basse, rafale la plus forte. */
function weatherAt(meteo: MeteoPack | null, iso: string) {
  const key = parisHour(iso);
  let hpa: number | null = null;
  let gust: number | null = null;
  let dir: number | null = null;
  for (const m of meteo?.meteo ?? []) {
    if (m.id === "loudeac") continue; // secteur intérieur
    const i = m.hourly.time.indexOf(key);
    if (i < 0) continue;
    const p = m.hourly.pressure_msl[i];
    const g = m.hourly.wind_gusts_10m[i];
    if (p != null && (hpa == null || p < hpa)) hpa = p;
    if (g != null && (gust == null || g > gust)) {
      gust = g;
      dir = m.hourly.wind_direction_10m?.[i] ?? null;
    }
  }
  return { hpa, gust, onshore: onshore(dir) };
}

function coastBrick(tides: TidePack | null, meteo: MeteoPack | null, surges: SurgeAtHigh[] | null | undefined) {
  if (!tides) return null;
  const highs = (tides.events ?? [])
    .filter((e) => e.kind === "PM")
    .map((e) => {
      const w = weatherAt(meteo, e.t);
      const shom = surgeNear(surges, e.t);
      return {
        t: e.t,
        h: e.h,
        coeff: coeffNear(tides.highs, e.t),
        hpa: w.hpa,
        surgeCm: shom?.cm ?? (w.hpa == null ? null : inverseBarometerCm(w.hpa)),
        surgeShom: shom?.lieu ?? null,
        gust: w.gust,
        onshore: w.onshore,
      };
    });
  return { harbor: tides.harbor, source: tides.source, coeffAvailable: (tides.highs?.length ?? 0) > 0, highs };
}

/** Pression la plus basse prévue sur 72 h, tous secteurs. */
function pressureBrick(meteo: MeteoPack | null, nowMs: number) {
  let best: { hpa: number; t: string; gust: number | null } | null = null;
  const from = parisHour(new Date(nowMs).toISOString());
  const to = parisHour(new Date(nowMs + 72 * HOUR).toISOString());
  for (const m of meteo?.meteo ?? []) {
    m.hourly.time.forEach((t, i) => {
      const p = m.hourly.pressure_msl[i];
      if (t < from || t > to || p == null) return;
      if (!best || p < best.hpa) best = { hpa: p, t, gust: m.hourly.wind_gusts_10m[i] ?? null };
    });
  }
  if (!best) return null;
  const b = best as { hpa: number; t: string; gust: number | null };
  // Heure locale Open-Meteo → ISO (hiver +01:00, été +02:00).
  const iso = [`${b.t}:00+01:00`, `${b.t}:00+02:00`].map((x) => new Date(x).toISOString()).find((x) => parisHour(x) === b.t);
  return { hpa: b.hpa, t: iso ?? new Date(`${b.t}:00+01:00`).toISOString(), gust: b.gust };
}

function vigilanceBrick(v: Vigilance | null, bulletins: Bulletins) {
  return {
    troncons: (v?.troncons ?? []).filter((t) => t.level >= 0).map((t) => ({ code: t.code, label: t.name, level: t.level })),
    bulletin: bulletins.local ? { comment: bulletins.local.comment, nextUpdate: bulletins.local.nextUpdate } : null,
  };
}

function alertBrick(card: Vigilance["apic"] | undefined) {
  if (!card || card.count == null) return { error: "carte non lue", communes: [], echeance: null };
  return { error: null, echeance: card.echeance || null, communes: (card.detail ?? []).filter((c) => c.niveau >= 1) };
}

type EnjeuxSummary = {
  perimetre: string;
  /** Périmètre dit dans le bulletin : « le tronçon BT14 (48 communes) », « la commune de la station ». */
  zone: string;
  en_zone: Array<{ nom: string; commune: string; places: number | null; detail: string | null }>;
  proximite: number;
};

/** Détail d'exposition : aléa du PPR, sinon zone réglementaire, sinon Atlas des zones inondables. */
function detailExposition(x: McpResult): string | null {
  const a = x.ppri_alea?.[0];
  if (a?.alea) return `aléa ${a.alea}`;
  const z = x.ppri_zone_reglementaire?.[0];
  if (z?.zone) return `zone ${String(z.zone).replace(/^zone\s+/i, "")}`;
  if (x.azi?.length) return "atlas des zones inondables";
  return null;
}

/** Mentionne un des PPR de submersion (zone, aléa ou zone proche). */
function surSubmersion(x: McpResult) {
  const refs = [...(x.ppri_alea ?? []), ...(x.ppri_zone_reglementaire ?? [])].map((z: McpResult) => z.ppri);
  const near = (x.zones_proches ?? []).map((z: McpResult) => z.source);
  return [...refs, ...near].some((n: string) => PPR_SUBMERSION.includes(n));
}

function resume(r: McpResult, keep: (e: McpResult) => boolean = () => true): EnjeuxSummary {
  const list = ((r.etablissements ?? []) as McpResult[]).filter(keep);
  const n = typeof r.communes === "number" ? r.communes : null;
  return {
    perimetre: String(r.perimetre ?? ""),
    zone: r.troncon
      ? `le tronçon ${r.troncon}${n ? ` (${n} communes)` : ""}`
      : n === 1
        ? "la commune de la station"
        : String(r.perimetre ?? ""),
    en_zone: list
      .filter((e) => e.exposition?.statut === "en_zone_inondable")
      .map((e) => ({
        nom: String(e.nom),
        commune: String(e.commune ?? ""),
        places: typeof e.capacite_hebergement === "number" ? e.capacite_hebergement : null,
        detail: detailExposition(e.exposition),
      })),
    proximite: list.filter((e) => e.exposition?.statut === "a_proximite").length,
  };
}

/** Établissements sensibles en zone d'un périmètre (connecteur Crues 22), 24 h de cache : relevé hebdomadaire. */
function enjeux(key: string): Promise<EnjeuxSummary> {
  return cached(`enjeux-${key}`, 24 * 3600_000, async () => {
    const [kind, code] = key.split(":");
    if (kind === "station") return resume(await mcp("get_enjeux_sensibles", { station: code }));
    if (kind === "troncon") return resume(await mcp("get_enjeux_sensibles", { troncon: code }));
    const parts = await Promise.all(COMMUNES_SUBMERSION.map((c: string) => mcp("get_enjeux_sensibles", { commune: c })));
    const merged = parts.map((r) => resume(r, (e) => surSubmersion(e.exposition ?? {})));
    return {
      perimetre: "communes des PPR de submersion marine",
      zone: "les communes des PPR de submersion marine",
      en_zone: merged.flatMap((m) => m.en_zone),
      proximite: merged.reduce((a, m) => a + m.proximite, 0),
    };
  });
}

/** Briques lues, avant rédaction. */
export type SituationInputs = {
  snap: HydroSnapshot | null;
  vigilance: Vigilance | null;
  bulletins: Bulletins;
  tides: TidePack | null;
  meteo: MeteoPack | null;
  prev: PrevisionsPack | null;
  /** Surcotes du Shom ; absentes (rejeu, panne) : estimées par la pression. */
  surges?: SurgeAtHigh[] | null;
};

/**
 * Briques du bulletin à l'instant `nowMs`, à partir de données déjà lues : pas
 * d'horloge ni de réseau ici, pour que le rejeu d'un épisode passé
 * (`scripts/rejeu/`) suive exactement le même chemin que le site.
 */
export function buildBricks({ snap, vigilance, bulletins, tides, meteo, prev, surges }: SituationInputs, nowMs: number) {
  return {
    at: new Date(nowMs).toISOString(),
    vigilance: vigilanceBrick(vigilance, bulletins),
    apic: alertBrick(vigilance?.apic),
    flash: alertBrick(vigilance?.flash),
    stations: stationsBrick(snap, prev, nowMs),
    zones: zonesBrick(meteo, nowMs),
    coast: coastBrick(tides, meteo, surges),
    pressure: pressureBrick(meteo, nowMs),
  };
}

/** Établissements sensibles des seuls périmètres signalés, puis rédaction finale. */
export async function composeWithEnjeux(bricks: ReturnType<typeof buildBricks>) {
  const keys = enjeuxRequests(bricks);
  const found = await Promise.all(keys.map((k: string) => enjeux(k).catch(() => null)));
  return composeBulletin({ ...bricks, enjeux: Object.fromEntries(keys.map((k: string, i: number) => [k, found[i]])) });
}

/** Surcotes prévues par le Shom, 10 minutes de cache ; une prévision de plus de 3 h n'est pas resservie. */
function loadSurges(): Promise<SurgeAtHigh[]> {
  return cached("surcote-bulletin-v2", 600_000, async () => {
    const surges = shomSurges(await mcp("get_marees", { port: "Perros-Guirec" }));
    if (!surges.length) throw new Error("surcote du Shom non lue");
    return surges;
  }, 3 * HOUR);
}

async function loadSituationUncached() {
  const nowMs = Date.now();
  const [snap, vigilance, tides, meteo, bulletins, prev, surges] = await Promise.all([
    // Le bulletin attend un relevé de moins de 10 min plutôt que d'en rédiger un ancien.
    loadHydro({ maxAgeMs: 10 * 60_000 }).catch(() => null),
    loadVigilance().catch(() => null),
    loadTides().catch(() => null),
    loadMeteoPack().catch(() => null),
    loadBulletins().catch((e: Error): Bulletins => ({ error: e.message, local: null, national: { error: e.message } })),
    cached("previsions", 600_000, loadPrevisions).catch(() => null),
    loadSurges().catch(() => null),
  ]);
  const bricks = buildBricks({ snap, vigilance, bulletins, tides, meteo, prev, surges }, nowMs);
  return {
    ...signalerInconnu(await composeWithEnjeux(bricks), bricks),
    sources: {
      hauteurs: snap?.fetchedAt ?? null,
      vigilance: vigilance?.lu ?? null,
      bulletin: vigilance?.bulletinAt ?? null,
      /** Lecture Open-Meteo d'où viennent la pluie et la pression du bulletin. */
      meteo: meteo?.fetchedAt ?? null,
      /** Non nul : pluie du secours Météo-France (ni pression ni vent). */
      meteo_secours: meteo?.secours ?? null,
    },
  };
}

export type Situation = Awaited<ReturnType<typeof loadSituationUncached>>;

/** 2 minutes : les briques ont déjà leur propre cache ; un bulletin de plus de 10 min n'est pas resservi. */
export function loadSituationJournal(): Promise<Situation> {
  return cached("bulletin-v2", 120_000, loadSituationUncached, 3600_000, 10 * 60_000);
}
