/**
 * Lecture commune de la pluie et des sols (Open-Meteo), une fois par heure
 * pour Crues 22, son connecteur et Ruissellement 22 : fonctions pures, testées
 * dans scripts/meteo-commune.test.ts. La lecture elle-même est dans
 * src/lib/server/meteo.server.ts.
 *
 * Les heures sont gardées en temps Unix (absolu) ; elles ne deviennent des
 * heures de Paris qu'au moment de servir, avec « maintenant » de ce moment-là.
 */
import { METEO_ZONES } from "./catalog";
import { soilAt } from "./soil";
import { parisHourIso, SOIL_MAX_AGE_H } from "./time";
import type { MeteoPack, SecoursMeteo } from "./types";

type Serie = Array<number | null>;
export type OmUnix = {
  hourly?: { time?: number[]; [k: string]: Serie | number[] | undefined };
  daily?: { time?: number[]; [k: string]: Serie | number[] | undefined };
};

export type MeteoCommune = {
  /** Heure de lecture d'Open-Meteo (ISO). */
  lu_le: string;
  /** Prévision des cinq secteurs, dans l'ordre du catalogue. */
  meteo: OmUnix[];
  /** Humidité des sols des mêmes secteurs ; vide si elle n'a pas été lue. */
  sols: OmUnix[];
  sols_lus_le: string | null;
  /** Saint-Brieuc pour Ruissellement 22 (pluie, averses, température) ; null si non lue. */
  ville: MeteoVille | null;
  /** Présent quand la pluie vient du secours Météo-France, pas d'Open-Meteo. */
  secours?: SecoursMeteo;
};

/**
 * Relevé du secours Météo-France publié par le connecteur Crues 22
 * (https://crues22-mcp-git.vercel.app/pluie-mf.json) : pluie de chaque heure
 * des modèles AROME 0,025° puis ARPEGE 0,1°, lus en direct (« Données PNT »,
 * data.gouv.fr), en dixièmes de mm, datée à la fin de l'heure (UTC) comme
 * Open-Meteo.
 */
export type ReleveMf = {
  genere_utc: string;
  calculs: { arome: string; arpege: string };
  arome_jusqu_a: string;
  premiere_heure: string;
  points: Array<[number, number]>;
  pluie: Array<Array<number | null>>;
};

export const SOURCE_SECOURS =
  "Météo-France en direct (secours d’Open-Meteo) : modèles AROME 0,025° puis ARPEGE 0,1°, « Données PNT » sur data.gouv.fr";
/** Comme le connecteur : un relevé dont le calcul AROME a plus de 18 h n'est plus servi. */
export const AGE_MAX_SECOURS_H = 18;

export type MeteoVille = OmUnix & {
  lu_le: string;
  /** Départ du calcul AROME de Météo-France (s Unix) ; null si inconnu. */
  calcul: number | null;
};

const HEURE = 3600_000;
/** Minute de la relecture : juste avant le passage horaire du site (7 * * * *). */
const MINUTE = 5;
const JOURS = 5;

/** Temps écoulé depuis le dernier « HH:05 » : une lecture plus ancienne est à refaire. */
export function depuisRelecture(now = Date.now()) {
  return (((now - MINUTE * 60_000) % HEURE) + HEURE) % HEURE;
}

/**
 * Pluie des cinq secteurs tirée du relevé Météo-France, au format d'Open-Meteo
 * (temps Unix) : pluie horaire jusqu'à la dernière heure prévue, cumul des
 * seuls jours de Paris complets, rien d'autre (ni température, ni vent, ni
 * pression). Lève une erreur si le relevé est trop ancien ou s'il manque un
 * secteur.
 */
export function secoursMeteoFrance(r: ReleveMf, pourquoi: string, now = Date.now()) {
  const age = (now - Date.parse(r.calculs?.arome)) / HEURE;
  if (!(age >= -1 && age <= AGE_MAX_SECOURS_H)) {
    throw new Error(
      `secours Météo-France ${age < -1 ? "postérieur à l’heure demandée" : "trop ancien"} (calcul AROME du ${r.calculs?.arome})`,
    );
  }
  const t0 = Date.parse(r.premiere_heure) / 1000;
  const meteo: OmUnix[] = METEO_ZONES.map((z) => {
    const n = r.points.findIndex(([la, lo]) => Math.abs(la - z.lat) < 1e-4 && Math.abs(lo - z.lon) < 1e-4);
    if (n < 0) throw new Error(`secours Météo-France : secteur ${z.name} absent du relevé`);
    const brut = r.pluie[n] ?? [];
    let fin = brut.length;
    while (fin > 0 && brut[fin - 1] == null) fin--;
    const time = brut.slice(0, fin).map((_, k) => t0 + k * 3600);
    const precipitation = brut.slice(0, fin).map((v) => (v == null ? null : v / 10));
    // Jour de Paris de chaque heure (étiquette 0 h à 23 h, comme le cumul d'Open-Meteo).
    const jours = new Map<string, { debut: number; heures: string[]; somme: number; trou: boolean }>();
    time.forEach((s, k) => {
      const h = parisHourIso(new Date(s * 1000));
      const j = jours.get(h.slice(0, 10)) ?? { debut: s, heures: [], somme: 0, trou: false };
      j.heures.push(h.slice(11, 13));
      if (precipitation[k] == null) j.trou = true;
      else j.somme += precipitation[k] as number;
      jours.set(h.slice(0, 10), j);
    });
    const complets = [...jours.values()].filter(
      (j) => !j.trou && j.heures[0] === "00" && j.heures[j.heures.length - 1] === "23",
    );
    return {
      hourly: { time, precipitation },
      daily: {
        time: complets.map((j) => j.debut),
        precipitation_sum: complets.map((j) => Math.round(j.somme * 10) / 10),
      },
    };
  });
  const secours: SecoursMeteo = {
    source: SOURCE_SECOURS,
    calcul_arome: r.calculs.arome,
    calcul_arpege: r.calculs.arpege,
    arome_jusqu_a: r.arome_jusqu_a,
    pourquoi,
  };
  return { lu_le: r.genere_utc, meteo, secours };
}

const heureParis = (iso: string) => `${Number(parisHourIso(new Date(iso)).slice(11, 13))}\u00a0h`;
const jourHeureParis = (iso: string) =>
  `${new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long" }).format(new Date(iso))} ${heureParis(iso)}`;

/** « calcul AROME de 10 h jusqu'à lundi 13 h, puis ARPEGE de 7 h » (heures de Paris). */
export function calculsSecours(s: SecoursMeteo) {
  return `calcul AROME de ${heureParis(s.calcul_arome)} jusqu’à ${jourHeureParis(s.arome_jusqu_a)}, puis ARPEGE de ${heureParis(s.calcul_arpege)}`;
}

const serie = (x: unknown): Serie => (Array.isArray(x) ? (x as Serie) : []);

/** Paquet de la page (heures de Paris), à l'instant `now`. */
export function paquetMeteo(brut: MeteoCommune, now = Date.now()): MeteoPack {
  const maintenant = parisHourIso(new Date(now));
  const aujourdhui = maintenant.slice(0, 10);
  const heures = new Map<number, string>();
  const paris = (s: number) => {
    let h = heures.get(s);
    if (!h) heures.set(s, (h = parisHourIso(new Date(s * 1000))));
    return h;
  };

  const meteo = METEO_ZONES.map((z, i) => {
    const h = brut.meteo[i]?.hourly ?? {};
    const d = brut.meteo[i]?.daily ?? {};
    const toutes = (h.time ?? []).map(paris);
    // Une lecture d'avant minuit contient encore la veille : la page commence à
    // aujourd'hui, comme la réponse d'Open-Meteo.
    const debut = toutes.findIndex((t) => t.slice(0, 10) >= aujourdhui);
    const a = debut < 0 ? toutes.length : debut;
    const b = a + JOURS * 24;
    const heure = (cle: string) => serie(h[cle]).slice(a, b);
    // Midi du jour : le jour de Paris, quel que soit le changement d'heure.
    const jours = (d.time ?? []).map((s) => paris(s + 12 * 3600).slice(0, 10));
    const j = jours.findIndex((x) => x >= aujourdhui);
    const ja = j < 0 ? jours.length : j;
    const jour = (cle: string) => serie(d[cle]).slice(ja, ja + JOURS);

    const time = toutes.slice(a, b);
    const precipitation = heure("precipitation");
    const n = Math.max(0, time.findIndex((t) => t >= maintenant));
    const somme = (xs: Serie) => xs.reduce<number>((s, x) => s + (x ?? 0), 0);
    const passees = precipitation.slice(Math.max(0, n - 12), n);
    return {
      id: z.id,
      name: z.name,
      zone: z.zone,
      hourly: {
        time,
        precipitation,
        temperature_2m: heure("temperature_2m"),
        wind_speed_10m: heure("wind_speed_10m"),
        wind_gusts_10m: heure("wind_gusts_10m"),
        wind_direction_10m: heure("wind_direction_10m"),
        pressure_msl: heure("pressure_msl"),
      },
      daily: {
        time: jours.slice(ja, ja + JOURS),
        precipitation_sum: jour("precipitation_sum"),
        temperature_2m_max: jour("temperature_2m_max"),
        temperature_2m_min: jour("temperature_2m_min"),
      },
      rainNow: precipitation[n] ?? 0,
      rain12h: passees.length ? somme(passees) : null,
      rain24h: somme(precipitation.slice(n, n + 24)),
    };
  });

  const sols = METEO_ZONES.map((z, i) => {
    const h = brut.sols[i]?.hourly ?? {};
    const time = (h.time ?? []).map(paris);
    let idx = time.findIndex((t) => t >= maintenant);
    if (idx < 0) idx = Math.max(0, time.length - 1);
    return { id: z.id, name: z.name, zone: z.zone, rivers: z.rivers, ...soilAt({ ...h, time }, idx) };
  });

  // Lus il y a trop longtemps, les sols ne sont plus donnés comme actuels.
  const solsActuels =
    brut.sols.length > 0 && now - Date.parse(brut.sols_lus_le ?? "") <= SOIL_MAX_AGE_H * HEURE;
  const paquet: MeteoPack = { source: "open-meteo", fetchedAt: brut.lu_le, meteo, sols: solsActuels ? sols : [] };
  return brut.secours ? { ...paquet, source: "meteo-france-secours", secours: brut.secours } : paquet;
}
