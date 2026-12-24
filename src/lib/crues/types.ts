export type VigiLevel = -1 | 0 | 1 | 2 | 3;

export type TabId = "carte" | "stations" | "journal" | "previsions48" | "meteo" | "sols" | "webcams";

export type MapOverlay = "none" | "sols" | "pluie" | "surcote" | "previsions";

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

export type SoilLayer = {
  key: string;
  label: string;
  weight: number;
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

export type SoilLayerValue = {
  key: string;
  label: string;
  /** Humidité volumique (m³/m³) ; null = non disponible. */
  theta: number | null;
  /** Indice de saturation de la tranche (0–100 %) ; null = non disponible. */
  index: number | null;
};

export type SoilPackItem = {
  id: string;
  name: string;
  zone: string;
  rivers: string[];
  layers: SoilLayerValue[];
  /** Indice pondéré des 5 tranches ; null si une tranche manque. */
  composite: number | null;
  /** Heure de la valeur (Paris). */
  at: string | null;
};

export type MeteoPack = {
  source: string;
  /** Heure de lecture d'Open-Meteo (ISO) : la même lecture sert la carte, l'onglet Météo et le bulletin. */
  fetchedAt?: string;
  meteo: MeteoPackItem[];
  sols: SoilPackItem[];
};

export type ForecastPoint = { t: string; moy: number; min: number; max: number };

export type StationForecast = {
  points: ForecastPoint[];
  produced?: string;
};

export type PrevisionsPack = {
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
  stations: Record<string, StationForecast>;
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
