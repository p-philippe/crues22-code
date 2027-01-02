import type { Harbor, MeteoZone, Station, Webcam } from "./types";
import stationsData from "./stations.json";
import webcamsData from "./webcams.json";
import catalogueMeta from "./catalogue-meta.json";

// Stations : src/lib/crues/stations.json, dont les seuils s1/s2/s3, les crues
// (floods) et le tronçon sont recopiés du catalogue du connecteur Crues 22 par
// scripts/sync-catalogue.mjs (chaque semaine) : ne pas les éditer à la main.
export const STATIONS: Station[] = stationsData as Station[];
export const CATALOGUE = catalogueMeta;

export const STATION_BY_CODE: Record<string, Station> = Object.fromEntries(
  STATIONS.map((s) => [s.code, s]),
);

export const METEO_ZONES: MeteoZone[] = [
  {
    "id": "st-brieuc",
    "name": "Saint-Brieuc",
    "zone": "Baie de Saint-Brieuc",
    "lat": 48.51,
    "lon": -2.77,
    "rivers": [
      "Gouessant",
      "Gouët",
      "Ic"
    ]
  },
  {
    "id": "lannion",
    "name": "Lannion",
    "zone": "Trégor",
    "lat": 48.73,
    "lon": -3.46,
    "rivers": [
      "Jaudy",
      "Léguer",
      "Guindy"
    ]
  },
  {
    "id": "guingamp",
    "name": "Guingamp",
    "zone": "Argoat",
    "lat": 48.56,
    "lon": -3.15,
    "rivers": [
      "Trieux",
      "Leff"
    ]
  },
  {
    "id": "loudeac",
    "name": "Loudéac",
    "zone": "Centre / Blavet",
    "lat": 48.18,
    "lon": -2.75,
    "rivers": [
      "Blavet",
      "Oust",
      "Lié"
    ]
  },
  {
    "id": "dinan",
    "name": "Dinan",
    "zone": "Rance / est",
    "lat": 48.45,
    "lon": -2.04,
    "rivers": [
      "Rance",
      "Arguenon"
    ]
  }
] as const;
export const HARBORS: Harbor[] = [
  {
    "id": "st-cast",
    "name": "Saint-Cast-le-Guildo",
    "lat": 48.645,
    "lon": -2.26
  },
  {
    "id": "erquy",
    "name": "Erquy",
    "lat": 48.645,
    "lon": -2.475
  },
  {
    "id": "legue",
    "name": "Le Légué (Saint-Brieuc)",
    "lat": 48.545,
    "lon": -2.735
  },
  {
    "id": "paimpol",
    "name": "Paimpol",
    "lat": 48.795,
    "lon": -3.035
  },
  {
    "id": "perros",
    "name": "Perros-Guirec",
    "lat": 48.825,
    "lon": -3.44
  },
  {
    "id": "locquemeau",
    "name": "Locquémeau (Lannion)",
    "lat": 48.735,
    "lon": -3.575
  }
] as const;
/** Liste tenue par le connecteur Crues 22, recopiée par scripts/sync-catalogue.mjs. */
export const WEBCAMS: Webcam[] = webcamsData as Webcam[];;


export const MAP_CENTER: [number, number] = [48.44, -2.85];
export const MAP_ZOOM = 9;
export const WEBCAM_CENTER: [number, number] = [48.66, -2.85];
export const WEBCAM_ZOOM = 9;

export const WEBCAM_ZONES = [
  { id: "all", label: "Toutes" },
  { id: "tregor", label: "Trégor" },
  { id: "goelo", label: "Goëlo" },
  { id: "baie", label: "Baie" },
  { id: "penthievre", label: "Penthièvre" },
  { id: "rance", label: "Rance" },
] as const;

// Tronçons Vigicrues des stations (rattachement officiel), déduits du catalogue.
export const TRONCON_CODES: string[] = [...new Set(STATIONS.map((s) => s.troncon).filter((t): t is string => Boolean(t)))].sort();

export const OPEN_METEO = "https://api.open-meteo.com/v1/forecast";
export const OPEN_METEO_MARINE = "https://marine-api.open-meteo.com/v1/marine";
