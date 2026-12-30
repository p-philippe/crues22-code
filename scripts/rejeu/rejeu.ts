/**
 * Rejeu du bulletin Crues 22 sur un épisode passé.
 *
 * Reconstitue, pour un instant T, ce que le site aurait lu à T, puis rédige le
 * bulletin par le même chemin que /api/situation (`buildBricks`, `composeBulletin`) :
 *
 *   - hauteurs : mesures brutes Hydroportail jusqu'à T (20 h, comme Hub'Eau
 *     dans hydro.server.ts), tendance par `tendance()` ;
 *   - vigilance : bulletin du SPC en vigueur à T (transcrit dans vigilance.json),
 *     sinon « non lue » ;
 *   - pluie, pression, vent : prévision connue à T (Open-Meteo previous runs :
 *     jour J = run du jour, J+1 = run de la veille, etc.) ;
 *   - sols : humidité par tranche à l'heure de T ;
 *   - marées : Open-Meteo Marine recalé comme le site ; coefficients cités par
 *     le SPC dans le bulletin en vigueur, sinon aucun ;
 *   - APIC, Vigicrues Flash, prévisions Vigicrues : pas d'archive, « non lues ».
 *
 * Usage :
 *   npx tsx scripts/rejeu/rejeu.ts --donnees DIR --vigilance FICHIER --a 2026-02-18T09:00:00Z [--enjeux]
 *   npx tsx scripts/rejeu/rejeu.ts --donnees DIR --vigilance FICHIER --de ISO --jusqua ISO --pas 1 --json SORTIE
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { composeBulletin } from "../../src/lib/crues/bulletin.mjs";
import { METEO_ZONES, STATIONS } from "../../src/lib/crues/catalog";
import {
  attachCoefficients,
  recaler,
  type ApiMareeDay,
} from "../../src/lib/crues/tide-coeff";
import { parisParts } from "../../src/lib/crues/time";
import { tendance } from "../../src/lib/crues/trend";
import type {
  HydroSnapshot,
  MeteoPack,
  Observation,
  TidePack,
  Vigilance,
  VigiLevel,
} from "../../src/lib/crues/types";
import { tideEvents } from "../../src/lib/server/coefficient.server";
import { buildBricks, composeWithEnjeux } from "../../src/lib/server/situation.server";
import type { Bulletins } from "../../src/lib/server/vigilance.server";

/**
 * Avance du modèle de marée dans le jeu enregistré : 39 min. Open-Meteo l'a
 * corrigée depuis (pleine mer du 10/02/2026 : 10:07 UTC enregistrée, 10:45 relue
 * le 29/12/2026) ; le recalage du site (`CALAGE_PERROS`) ne vaut plus pour ce jeu.
 */
const CALAGE_JEU = { avanceMin: 39, zeroCartesM: 6.0 };

const HOUR = 3_600_000;

/** Libellés des tronçons du 22 (connecteur Crues 22, get_vigilance). */
const TRONCONS: Record<string, string> = {
  BT13: "Leguer - Guindy - Jaudy",
  BT14: "Trieux - Leff - Gouët",
  BT15: "Gouessant - Arguenon - Rance",
  BT2: "Aulne",
  BT5: "Blavet",
  BT7: "Oust",
};

type Pt = { t: number; h: number };
type SpcBulletin = {
  emis: string;
  prochain: string;
  source: string;
  commentaire: string;
  troncons: Record<string, number>;
  coefficients?: ApiMareeDay[];
};

// ---------------------------------------------------------------- lecture des sources

type OmLoc = { hourly: Record<string, Array<number | null> | string[]> };
type Mer = { minutely_15: { time: string[]; sea_level_height_msl: Array<number | null> } };

/**
 * Sources d'un épisode, lues une fois. Une source absente (`null`) est rejouée
 * comme une source que le site n'a pas pu lire : pas de pluie ni de pression
 * sans Open-Meteo, pas de marée sans Open-Meteo Marine.
 */
export type Sources = {
  heights: Map<string, Pt[]>;
  meteo: OmLoc[] | null;
  /** Indice des sols de Météo-France (SIM2) par secteur et par jour. */
  sols: { jours: string[]; swi: Record<string, number[]> } | null;
  mer: Mer | null;
};

function lireJson<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  const json = JSON.parse(readFileSync(path, "utf8"));
  // Open-Meteo répond { error, reason } quand son quota est épuisé.
  return json && !json.error ? (json as T) : null;
}

export function loadSources(dir: string): Sources {
  return {
    heights: loadHeights(dir),
    meteo: lireJson<OmLoc[]>(join(dir, "meteo-previsions.json")),
    sols: lireJson<NonNullable<Sources["sols"]>>(join(dir, "sols.json")),
    mer: lireJson<Mer>(join(dir, "mer-perros.json")),
  };
}

export function loadHeights(dir: string): Map<string, Pt[]> {
  const out = new Map<string, Pt[]>();
  for (const f of readdirSync(join(dir, "hauteurs"))) {
    const json = JSON.parse(readFileSync(join(dir, "hauteurs", f), "utf8"));
    const pts = (json.series?.data ?? [])
      .filter((p: { v: number | null }) => p.v != null)
      .map((p: { t: string; v: number }) => ({ t: Date.parse(p.t), h: p.v / 1000 }))
      .sort((a: Pt, b: Pt) => a.t - b.t);
    out.set(f.replace(/\.json$/, ""), pts);
  }
  return out;
}

/** « 18.02.2026 à 16h00 » (heure de Paris) → ms. */
function parseProchain(s: string) {
  const m = s.match(/(\d{2})\.(\d{2})\.(\d{4}) à (\d{2})h(\d{2})/);
  if (!m) return NaN;
  const local = `${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}`;
  for (const off of ["+01:00", "+02:00"]) {
    const t = Date.parse(`${local}:00${off}`);
    const p = parisParts(new Date(t));
    if (`${p.date}T${String(p.hour).padStart(2, "0")}` === local.slice(0, 13)) return t;
  }
  return Date.parse(`${local}:00+01:00`);
}

/** Bulletin du SPC en vigueur à T : émis avant T, et T avant le prochain bulletin annoncé. */
export function bulletinAt(bulletins: SpcBulletin[], t: number) {
  return bulletins.find((b) => Date.parse(b.emis) <= t && t <= parseProchain(b.prochain)) ?? null;
}

// ---------------------------------------------------------------- briques à l'instant T

function snapshotAt(heights: Map<string, Pt[]>, t: number): HydroSnapshot {
  const observations: Record<string, Observation> = {};
  for (const st of STATIONS) {
    const pts = (heights.get(st.code) ?? []).filter((p) => p.t <= t);
    const last = pts.at(-1);
    // Hub'Eau : 20 h de mesures ; une station sans mesure récente garde sa dernière valeur datée.
    const rows = pts.filter((p) => p.t >= t - 20 * HOUR);
    const tr = tendance(rows);
    observations[st.code] = {
      heightMm: last ? Math.round(last.h * 1000) : null,
      heightM: last ? +last.h.toFixed(2) : null,
      date: last ? new Date(last.t).toISOString() : null,
      discharge: null,
      ...(tr.label === "insuffisant"
        ? { trendCmH: null, trendLabel: null }
        : {
            trendCmH: tr.cmh,
            trendLabel: tr.label,
            trendDeltaM: tr.deltaM,
            trendWindowH: tr.hours,
          }),
    };
  }
  return {
    observations,
    history: {},
    hours: [],
    vigi: {},
    troncons: [],
    connected: 0,
    fetchedAt: new Date(t).toISOString(),
  };
}

/** Prévision connue à T : valeur du run lancé (jours d'avance) avant l'heure prévue. */
function knownAt(h: OmLoc["hourly"], v: string, i: number, lead: number): number | null {
  if (lead > 3) return null;
  const key = lead <= 0 ? v : `${v}_previous_day${lead}`;
  const arr = h[key] as Array<number | null> | undefined;
  return arr?.[i] ?? null;
}

function meteoAt(src: Sources, t: number): MeteoPack | null {
  const prev = src.meteo;
  if (!prev) return null;
  const today = parisParts(new Date(t)).date;
  const nowKey = `${today}T${String(parisParts(new Date(t)).hour).padStart(2, "0")}:00`;
  const dayMs = (d: string) => Date.parse(`${d}T12:00:00Z`);
  const meteo = METEO_ZONES.map((z, k) => {
    const h = prev[k]!.hourly;
    const time = h.time as string[];
    const lead = (i: number) =>
      time[i]! < nowKey
        ? 0
        : Math.round((dayMs(time[i]!.slice(0, 10)) - dayMs(today)) / 86_400_000);
    const series = (v: string) => time.map((_, i) => knownAt(h, v, i, lead(i)));
    const precipitation = series("precipitation");
    const days = [...new Set(time.map((x) => x.slice(0, 10)))];
    const sums = days.map((d) => {
      const vals = time
        .map((x, i) => (x.startsWith(d) ? precipitation[i] : undefined))
        .filter((x) => x !== undefined);
      return vals.some((x) => x == null)
        ? null
        : +vals.reduce<number>((a, x) => a + (x ?? 0), 0).toFixed(1);
    });
    return {
      id: z.id,
      name: z.name,
      zone: z.zone,
      hourly: {
        time,
        precipitation,
        temperature_2m: [],
        wind_speed_10m: [],
        wind_gusts_10m: series("wind_gusts_10m"),
        wind_direction_10m: series("wind_direction_10m"),
        pressure_msl: series("pressure_msl"),
      },
      daily: {
        time: days,
        precipitation_sum: sums,
        temperature_2m_max: [],
        temperature_2m_min: [],
      },
      rainNow: 0,
      rain12h: null,
      rain24h: 0,
    };
  });
  // Publié vers 8 h UTC pour la veille : avant, le dernier jour connu est l'avant-veille.
  const publie = new Date(t - (new Date(t).getUTCHours() >= 8 ? 24 : 48) * HOUR).toISOString().slice(0, 10);
  const k = src.sols ? src.sols.jours.indexOf(publie) : -1;
  const soils = METEO_ZONES.flatMap((z) => (k < 0 ? [] : [{ id: z.id, v: src.sols!.swi[z.id]?.[k] ?? null, jour: publie }]));
  return { source: "open-meteo (rejeu)", fetchedAt: new Date(t).toISOString(), meteo, sols: soils };
}

function tidesAt(src: Sources, t: number, spc: SpcBulletin | null): TidePack | null {
  const raw = src.mer;
  if (!raw) return null;
  const events = recaler(
    tideEvents(raw.minutely_15.time, raw.minutely_15.sea_level_height_msl),
    CALAGE_JEU,
  );
  const highs = attachCoefficients(
    spc?.coefficients ?? [],
    events.filter((e) => e.kind === "PM"),
  );
  return {
    harbor: "Perros-Guirec",
    source: "Open-Meteo Marine recalé SHOM",
    days: [],
    events: events.filter((e) => Date.parse(e.t) > t - 6 * HOUR),
    nextHigh: null,
    nextLow: null,
    highs,
    coeffSource: highs.length ? "bulletin du SPC" : null,
    coeffError: highs.length ? null : "pas de coefficient cité par le SPC",
  };
}

function vigilanceAt(spc: SpcBulletin | null): { vigilance: Vigilance; bulletins: Bulletins } {
  const nonLue = { count: null, communes: [], echeance: "", ancienne: false };
  const troncons = spc
    ? Object.entries(spc.troncons).map(([code, level]) => ({
        code,
        name: TRONCONS[code] ?? code,
        level: level as VigiLevel,
      }))
    : [];
  return {
    vigilance: {
      bulletinAt: spc?.emis ?? null,
      source: "bulletin du SPC (rejeu)",
      text: "",
      maxLevel: (troncons.length ? Math.max(...troncons.map((x) => x.level)) : -1) as VigiLevel,
      troncons,
      apic: nonLue,
      flash: nonLue,
      lu: spc?.emis ?? "",
      remarks: [],
    },
    bulletins: spc
      ? {
          error: null,
          local: {
            territory: "Vilaine-Côtiers Bretons",
            published: spc.emis,
            nextUpdate: spc.prochain,
            maxLabel: null,
            comment: spc.commentaire,
            troncons: [],
          },
          national: {},
        }
      : {
          error: "pas de bulletin du SPC en vigueur dans l'archive",
          local: null,
          national: { error: "rejeu" },
        },
  } as { vigilance: Vigilance; bulletins: Bulletins };
}

export function bricksAt(src: Sources, spcList: SpcBulletin[], t: number) {
  const spc = bulletinAt(spcList, t);
  const { vigilance, bulletins } = vigilanceAt(spc);
  return {
    spc,
    bricks: buildBricks(
      {
        snap: snapshotAt(src.heights, t),
        vigilance,
        bulletins,
        tides: tidesAt(src, t, spc),
        meteo: meteoAt(src, t),
        prev: null,
      },
      t,
    ),
  };
}

/** Une ligne de la frise : ce que le bulletin aurait dit à cet instant. */
export type LigneFrise = {
  at: string;
  etat: string;
  vigilance: string | null;
  points: string[];
  surveiller: string[];
  titre: string;
  text: string;
};

/** Bulletin heure par heure (ou tous les `pasH` heures) de `de` à `jusqua` inclus. */
export function frise(
  src: Sources,
  spcList: SpcBulletin[],
  de: number,
  jusqua: number,
  pasH = 1,
): LigneFrise[] {
  const rows: LigneFrise[] = [];
  for (let t = de; t <= jusqua; t += pasH * HOUR) {
    const { spc, bricks } = bricksAt(src, spcList, t);
    const b = composeBulletin(bricks);
    rows.push({
      at: b.at,
      etat: b.etat,
      vigilance: spc?.emis ?? null,
      points: b.points.map((p: { id: string }) => p.id),
      surveiller: b.surveiller.map((p: { id: string }) => p.id),
      titre: b.titre,
      text: b.text,
    });
  }
  return rows;
}

export function lireVigilance(path: string): SpcBulletin[] {
  return (JSON.parse(readFileSync(path, "utf8")) as { bulletins: SpcBulletin[] }).bulletins;
}

// ---------------------------------------------------------------- ligne de commande

async function main() {
  const { values } = parseArgs({
    options: {
      donnees: { type: "string" },
      vigilance: { type: "string" },
      a: { type: "string" },
      de: { type: "string" },
      jusqua: { type: "string" },
      pas: { type: "string", default: "1" },
      json: { type: "string" },
      enjeux: { type: "boolean", default: false },
      briques: { type: "boolean", default: false },
    },
  });
  const src = loadSources(values.donnees!);
  const spcList = lireVigilance(values.vigilance!);

  if (values.a) {
    const t = Date.parse(values.a);
    const { spc, bricks } = bricksAt(src, spcList, t);
    const b = values.enjeux ? await composeWithEnjeux(bricks) : composeBulletin(bricks);
    console.log(b.text);
    console.log(
      `\n[vigilance : ${spc ? spc.source : "aucun bulletin du SPC en vigueur dans l'archive"}]`,
    );
    if (values.briques) console.log(JSON.stringify(bricks, null, 2));
    if (values.json) writeFileSync(values.json, JSON.stringify({ bricks, bulletin: b }, null, 2));
    return;
  }

  const rows = frise(
    src,
    spcList,
    Date.parse(values.de!),
    Date.parse(values.jusqua!),
    Number(values.pas),
  );
  for (const r of rows)
    console.log(`${r.at}  ${r.etat.padEnd(9)} ${r.points.join(" ")} | ${r.surveiller.join(" ")}`);
  if (values.json) writeFileSync(values.json, JSON.stringify(rows, null, 2));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
