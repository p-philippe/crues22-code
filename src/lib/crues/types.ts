export type VigiLevel = -1 | 0 | 1 | 2 | 3;

export type TabId = "accueil" | "carte" | "meteo";

/** Carte par commune affichée dans l'onglet « Pluie et sols ». */
export type CarteCommunes = "pluie" | "vent" | "sols";

export type MapOverlay = "none" | "sols" | "pluie" | "surcote";

export type FloodMark = {
  label: string;
  height: number;
};

export type Station = {
  code: string;
  name: string;
  river: string;
  predicted: boolean;
  /** Plus basse des trois plus hautes crues de référence (SPC) ; null si la station n'en a que deux. */
  s1: number | null;
  s2: number | null;
  /** Plus haute crue de référence. */
  s3: number;
  lat: number;
  lon: number;
  floods: FloodMark[];
  /** Tronçon Vigicrues officiel ; null si la station n'est rattachée à aucun. */
  troncon: string | null;
};

export type MeteoZone = {
  id: string;
  name: string;
  zone: string;
  lat: number;
  lon: number;
  rivers: string[];
};

export type Harbor = {
  id: string;
  name: string;
  lat: number;
  lon: number;
};

export type Webcam = {
  id: string;
  name: string;
  place: string;
  zone: string;
  href: string;
  host: string;
  lat: number;
  lon: number;
};

export type Observation = {
  heightMm: number | null;
  heightM: number | null;
  /** Date de la dernière mesure connue (UTC), même ancienne. */
  date: string | null;
  discharge: number | null;
  /** Tendance des 3 dernières heures (cm/h), calculée sur les mesures brutes ; null si moins de 2 mesures. */
  trendCmH: number | null;
  trendLabel: "hausse" | "baisse" | "stable" | null;
  /** Variation (m) sur la fenêtre de tendance et durée de cette fenêtre (h). */
  trendDeltaM?: number | null;
  trendWindowH?: number | null;
};

export type HistoryPoint = { t: string; h: number };

export type StationVigi = {
  level: VigiLevel;
  troncon: string | null;
  label: string;
  updated: string;
};

export type Troncon = {
  code: string;
  name: string;
  level: VigiLevel;
  updated: string;
  geometry?: {
    type: string;
    coordinates: unknown;
  };
};

export type HydroSnapshot = {
  observations: Record<string, Observation>;
  history: Record<string, HistoryPoint[]>;
  hours: string[];
  vigi: Record<string, StationVigi>;
  troncons: Troncon[];
  connected: number;
  fetchedAt: string;
  /** Qui a lu Hub'Eau ; contrôlé chaque jour par le connecteur. */
  lecteur?: LecteurMeteo;
  /** Hub'Eau n'a pas répondu : dernière lecture valide resservie. */
  stale?: boolean;
  /** Ce qui a manqué pendant la lecture (paquets Hub'Eau, InfoVigiCru…). */
  remarks?: string[];
};

export type AlertCard = {
  /** null = carte non lue. */
  count: number | null;
  communes: string[];
  /** Communes en alerte avec leur niveau (1 ou 2), pour le journal. */
  detail?: Array<{ nom: string; code: string; niveau: number }>;
  echeance: string;
  ancienne: boolean;
};

export type Vigilance = {
  /** Heure du bulletin Vigicrues (ISO) ; null si elle n'a pas été lue. */
  bulletinAt: string | null;
  /** « Prochaine actualisation au plus tard » annoncée par Vigicrues (ISO) ; null ou absente si non lue. */
  bulletinNextAt?: string | null;
  /** « Vigicrues (connecteur Crues 22) » ou « flux InfoVigiCru ». */
  source: string;
  text: string;
  maxLevel: VigiLevel;
  troncons: Array<{ code: string; name: string; level: VigiLevel }>;
  apic: AlertCard;
  flash: AlertCard;
  lu: string;
  remarks: string[];
};

export type HourlyMeteo = {
  time: string[];
  precipitation: Array<number | null>;
  temperature_2m: Array<number | null>;
  wind_speed_10m: Array<number | null>;
  wind_gusts_10m: Array<number | null>;
  wind_direction_10m: Array<number | null>;
  pressure_msl: Array<number | null>;
};

export type DailyMeteo = {
  time: string[];
  precipitation_sum: Array<number | null>;
  temperature_2m_max: Array<number | null>;
  temperature_2m_min: Array<number | null>;
};

export type MeteoPackItem = {
  id: string;
  name: string;
  zone: string;
  hourly: HourlyMeteo;
  daily: DailyMeteo;
  rainNow: number;
  rain12h: number | null;
  rain24h: number;
};

/** Pluie prévue prise chez Météo-France en direct parce qu'Open-Meteo ne répond pas. */
export type SecoursMeteo = {
  source: string;
  /** Départ des calculs AROME et ARPEGE (ISO UTC). */
  calcul_arome: string;
  calcul_arpege: string;
  /** Dernière heure prise d'AROME ; ARPEGE au-delà. */
  arome_jusqu_a: string;
  /** Pourquoi Open-Meteo n'est pas pris. */
  pourquoi: string;
};

/** Qui a lu la source : le connecteur Crues 22, ou ce site lui-même (secours). */
export type LecteurMeteo = "connecteur" | "direct";

/** Dernier indice des sols de Météo-France (SIM2) à la ville d'un secteur ; `jour` : AAAA-MM-JJ. */
export type SolSecteur = { id: string; v: number | null; jour: string | null };

export type MeteoPack = {
  /** "open-meteo", ou "meteo-france-secours" (pluie seule, voir `secours`). */
  source: string;
  /** Heure de lecture de la prévision (ISO) : la même lecture sert la carte, l'onglet Météo et le bulletin. */
  fetchedAt?: string;
  /** Absent quand la pluie vient du secours Météo-France. Lu par le contrôle quotidien du connecteur. */
  lecteur?: LecteurMeteo;
  meteo: MeteoPackItem[];
  /** Indice des sols Météo-France à la ville de chaque secteur ; vide s'il n'a pas été lu. */
  sols: SolSecteur[];
  secours?: SecoursMeteo;
};

export type ForecastPoint = { t: string; moy: number; min: number; max: number };

export type StationForecast = {
  points: ForecastPoint[];
  produced?: string;
};

export type PrevisionsPack = {
  /** Stations habituellement prévues dont la simulation n’a pas été lue. */
  nonLues?: string[];
  /**
   * false : le service des simulations Vigicrues n'a pas été lu (réponse en
   * échec ou de forme inconnue) — les zéros ne veulent alors rien dire.
   * Absent dans les réponses d'avant ce champ : traité comme lu.
   */
  lu?: boolean;
  /** Raison de l'échec de lecture. */
  error?: string;
  published: number;
  /** Stations habituellement prévues du 22 (interrogées) et stations lues. */
  attendues?: number;
  lues?: number;
  /** Qui a lu Vigicrues ; contrôlé chaque jour par le connecteur. */
  lecteur?: LecteurMeteo;
  stations: Record<string, StationForecast>;
};

/**
 * Prévision EXPÉRIMENTALE heure par heure du site Crues 22 (connecteur,
 * get_prevision_horaire) pour les stations où Vigicrues ne publie aucune
 * prévision. Jamais présentée comme une prévision Vigicrues.
 */
export type ModelStation = {
  nom: string;
  /** prevision | indisponible | sans_hauteur | hauteur_ancienne | sans_pluie_mesuree | sans_pluie_prevue */
  etat: string;
  motif?: string;
  /** Heure de la dernière hauteur mesurée, point de départ de la courbe. */
  emission?: string;
  depart?: number;
  points: ForecastPoint[];
  plusHaute?: { centrale: { date: string; m: number }; haute: { date: string; m: number } };
};

export type ModelPack = {
  lu: boolean;
  error?: string;
  calculeLe?: string;
  lecture?: string;
  stations: Record<string, ModelStation>;
};

export type CoeffDay = {
  date: string;
  am: number | null;
  pm: number | null;
  max: number | null;
};

export type CoefficientPack = {
  source: string;
  harbor: string;
  days: CoeffDay[];
};

export type TideEvent = { kind: "PM" | "BM"; t: string; h: number };

export type TidePack = {
  harbor: string;
  source?: string;
  /** Limites de la source (zéro hydrographique, marge du coefficient). */
  note?: string;
  days: CoeffDay[];
  events?: TideEvent[];
  nextHigh: { t: string; h: number } | null;
  nextLow: { t: string; h: number } | null;
  /** Coefficient de chaque pleine mer de Brest (heure recalée), pour les rattacher aux pleines mers du port. */
  highs?: Array<{ t: string; coeff: number }>;
  /** Source des coefficients (api-maree.fr), null s'ils n'ont pas été lus. */
  coeffSource?: string | null;
  /** Pourquoi les coefficients manquent (clé absente, API muette), null s'ils sont lus. */
  coeffError?: string | null;
};

export type Bulletin = {
  text: string;
  /** Heure du bulletin Vigicrues (ISO) ; null si non lue. */
  bulletinAt: string | null;
  at: string;
  source: string;
};

export type JournalEvent = {
  id: string;
  at: string;
  code: string;
  title: string;
  detail: string;
  level: VigiLevel;
};

/** Pleine mer à venir d'un port, avec le modèle du Shom (référence) et la surcote barométrique (contrôle). */
export type SurcotePleineMer = {
  /** Heure de la pleine mer astronomique (UTC). */
  t: string;
  /** Surcote du modèle du Shom (cm), pression et vent compris ; null si non lue. */
  shomCm: number | null;
  /** Niveau d'eau total du Shom au pic (m au-dessus du niveau moyen) ; null si non lu. */
  totalM: number | null;
  /** Heure du pic du niveau total du Shom. */
  picT: string | null;
  /** Surcote barométrique (cm) à la même heure : contrôle, jamais ajoutée au niveau du Shom. */
  baroCm: number | null;
  hpa: number | null;
};

export type SurcotePort = {
  /** Identifiant du connecteur (paimpol, perros, locquemeau, legue, erquy, saint-cast, lezardrieux). */
  id: string;
  name: string;
  /** Où le modèle est lu (point en mer au plus près du port). */
  lieu: string | null;
  pms: SurcotePleineMer[];
};

export type SurcotePack = {
  /** true si le Shom a été lu pour au moins une pleine mer. */
  lu: boolean;
  luLe: string | null;
  error?: string;
  avertissement?: string;
  ports: SurcotePort[];
};

/** Cumul de pluie mesurée ; `minimum` : des heures manquent, il a pu tomber davantage. */
export type PluieCumul = { mm: number; minimum: boolean };

/** Pluviomètre de Météo-France : cumuls jusqu'à sa dernière mesure. */
export type PluiePoste = {
  nom: string;
  /** Heure de la dernière mesure (UTC) ; null si le poste n'a rien transmis. */
  at: string | null;
  h1: number | null;
  h6: PluieCumul | null;
  h24: PluieCumul | null;
};

export type PluieMesureePack = {
  lu: boolean;
  luLe: string | null;
  /** Pluviomètres par zone météo (identifiants de METEO_ZONES), du plus arrosé sur 24 h au moins arrosé. */
  secteurs: Record<string, PluiePoste[]>;
};
