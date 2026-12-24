import type { Harbor, MeteoZone, SoilLayer, Station, Webcam } from "./types";
import stationsData from "./stations.json";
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
export const WEBCAMS: Webcam[] = [
  {
    "id": "perros-douaniers",
    "name": "Sentier des douaniers",
    "place": "Perros-Guirec · Ploumanac’h",
    "zone": "tregor",
    "href": "https://www.perros-guirec.com/accueil/haut-de-page/webcams/",
    "host": "perros-guirec.com",
    "lat": 48.8283,
    "lon": -3.4835
  },
  {
    "id": "trestraou",
    "name": "Plage de Trestraou",
    "place": "Perros-Guirec",
    "zone": "tregor",
    "href": "https://www.perros-guirec.com/accueil/haut-de-page/webcams/",
    "host": "perros-guirec.com",
    "lat": 48.8183,
    "lon": -3.454
  },
  {
    "id": "saint-guirec",
    "name": "Plage Saint-Guirec",
    "place": "Perros-Guirec · Ploumanac’h",
    "zone": "tregor",
    "href": "https://www.perros-guirec.com/accueil/haut-de-page/webcams/",
    "host": "perros-guirec.com",
    "lat": 48.8288,
    "lon": -3.4865
  },
  {
    "id": "port-perros",
    "name": "Port de Perros-Guirec",
    "place": "Perros-Guirec",
    "zone": "tregor",
    "href": "https://www.perros-guirec.com/accueil/haut-de-page/webcams/",
    "host": "perros-guirec.com",
    "lat": 48.8145,
    "lon": -3.4438
  },
  {
    "id": "ploumanach-port",
    "name": "Port de Ploumanac’h",
    "place": "Perros-Guirec",
    "zone": "tregor",
    "href": "https://www.perros-guirec.com/accueil/haut-de-page/webcams/",
    "host": "perros-guirec.com",
    "lat": 48.828,
    "lon": -3.4905
  },
  {
    "id": "tregastel",
    "name": "Trégastel",
    "place": "Côte de granit rose",
    "zone": "tregor",
    "href": "https://www.vision-environnement.com/livecams/webcam.php?webcam=tregastel",
    "host": "vision-environnement.com",
    "lat": 48.831,
    "lon": -3.508
  },
  {
    "id": "trestel",
    "name": "Plage de Trestel",
    "place": "Trévou-Tréguignec",
    "zone": "tregor",
    "href": "https://trevou-treguignec.bzh/trestel-en-webcam/",
    "host": "trevou-treguignec.bzh",
    "lat": 48.8164,
    "lon": -3.3575
  },
  {
    "id": "lannion",
    "name": "Lannion",
    "place": "Léguer",
    "zone": "tregor",
    "href": "https://www.vision-environnement.com/livecams/webcam.php?webcam=lannion",
    "host": "vision-environnement.com",
    "lat": 48.7326,
    "lon": -3.459
  },
  {
    "id": "lannion-aero",
    "name": "Aéroport de Lannion",
    "place": "Servel",
    "zone": "tregor",
    "href": "https://www.windy.com/webcams/1614240801",
    "host": "windy.com",
    "lat": 48.7544,
    "lon": -3.4719
  },
  {
    "id": "loguivy",
    "name": "Port de Loguivy-de-la-Mer",
    "place": "Ploubazlanec · Goëlo",
    "zone": "goelo",
    "href": "https://www.vision-environnement.com/livecams/webcam.php?webcam=loguivy",
    "host": "vision-environnement.com",
    "lat": 48.815,
    "lon": -3.0765
  },
  {
    "id": "brehec",
    "name": "Bréhec",
    "place": "Plouézec · Goëlo",
    "zone": "goelo",
    "href": "https://www.vision-environnement.com/livecams/webcam.php?webcam=brehec",
    "host": "vision-environnement.com",
    "lat": 48.7195,
    "lon": -2.947
  },
  {
    "id": "saint-quay",
    "name": "Saint-Quay-Portrieux",
    "place": "Plage du Casino",
    "zone": "baie",
    "href": "https://www.saintquayportrieux.com/webcam/",
    "host": "saintquayportrieux.com",
    "lat": 48.6515,
    "lon": -2.8305
  },
  {
    "id": "port-armor",
    "name": "Port d’Armor",
    "place": "Saint-Quay-Portrieux",
    "zone": "baie",
    "href": "https://www.port-armor.com/webcam/",
    "host": "port-armor.com",
    "lat": 48.649,
    "lon": -2.821
  },
  {
    "id": "binic",
    "name": "Port de Binic",
    "place": "Binic-Étables-sur-Mer",
    "zone": "baie",
    "href": "https://www.binicetablessurmer.com/webcam/",
    "host": "binicetablessurmer.com",
    "lat": 48.6014,
    "lon": -2.8218
  },
  {
    "id": "etables",
    "name": "Étables-sur-Mer",
    "place": "Plage des Godelins",
    "zone": "baie",
    "href": "https://www.binicetablessurmer.com/webcam/",
    "host": "binicetablessurmer.com",
    "lat": 48.6275,
    "lon": -2.8355
  },
  {
    "id": "legue",
    "name": "Port du Légué",
    "place": "Saint-Brieuc — embouchure du Gouët",
    "zone": "baie",
    "href": "https://www.baiedesaintbrieuc.com/webcams/",
    "host": "baiedesaintbrieuc.com",
    "lat": 48.5365,
    "lon": -2.7178
  },
  {
    "id": "rosaires",
    "name": "Plage des Rosaires",
    "place": "Plérin",
    "zone": "baie",
    "href": "https://www.baiedesaintbrieuc.com/webcams/",
    "host": "baiedesaintbrieuc.com",
    "lat": 48.555,
    "lon": -2.71
  },
  {
    "id": "valandre",
    "name": "Plage du Val-André",
    "place": "Pléneuf-Val-André",
    "zone": "penthievre",
    "href": "https://www.pleneufvalandretourisme.fr/webcam-du-val-andre/",
    "host": "pleneufvalandretourisme.fr",
    "lat": 48.5918,
    "lon": -2.5475
  },
  {
    "id": "dahouet",
    "name": "Port de Dahouët",
    "place": "Pléneuf-Val-André",
    "zone": "penthievre",
    "href": "https://www.pleneufvalandretourisme.fr/webcam-du-port-de-dahouet/",
    "host": "pleneufvalandretourisme.fr",
    "lat": 48.5783,
    "lon": -2.5695
  },
  {
    "id": "erquy",
    "name": "Port d’Erquy",
    "place": "Cap d’Erquy",
    "zone": "penthievre",
    "href": "https://www.ville-erquy.com/publications/webcam/",
    "host": "ville-erquy.com",
    "lat": 48.6312,
    "lon": -2.4628
  },
  {
    "id": "saint-cast-plage",
    "name": "Grande plage",
    "place": "Saint-Cast-le-Guildo",
    "zone": "rance",
    "href": "https://villedesaintcastleguildo.fr/webcams/",
    "host": "villedesaintcastleguildo.fr",
    "lat": 48.6298,
    "lon": -2.259
  },
  {
    "id": "saint-cast",
    "name": "Saint-Cast-le-Guildo",
    "place": "Port et front de mer",
    "zone": "rance",
    "href": "https://villedesaintcastleguildo.fr/webcams/",
    "host": "villedesaintcastleguildo.fr",
    "lat": 48.64,
    "lon": -2.247
  },
  {
    "id": "lancieux",
    "name": "Lancieux",
    "place": "Plage · estuaire de l’Arguenon",
    "zone": "rance",
    "href": "https://www.mairie-lancieux.fr/webcam-lancieux.html",
    "host": "mairie-lancieux.fr",
    "lat": 48.6075,
    "lon": -2.1508
  },
  {
    "id": "dinan",
    "name": "Dinan",
    "place": "Rance",
    "zone": "rance",
    "href": "https://www.vision-environnement.com/livecams/webcam.php?webcam=dinan",
    "host": "vision-environnement.com",
    "lat": 48.454,
    "lon": -2.046
  }
];

export const SOIL_LAYERS: SoilLayer[] = [
  { key: "soil_moisture_0_to_1cm", label: "0–1 cm", weight: 0.1 },
  { key: "soil_moisture_1_to_3cm", label: "1–3 cm", weight: 0.15 },
  { key: "soil_moisture_3_to_9cm", label: "3–9 cm", weight: 0.25 },
  { key: "soil_moisture_9_to_27cm", label: "9–27 cm", weight: 0.3 },
  { key: "soil_moisture_27_to_81cm", label: "27–81 cm", weight: 0.2 },
];

export const SOIL_DRY = 0.1;
export const SOIL_TYPICAL = 0.28;
export const SOIL_WET = 0.44;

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
