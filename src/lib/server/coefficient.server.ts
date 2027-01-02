/**
 * Marées de l'accueil : pleines et basses mers à Perros-Guirec et coefficients,
 * lus par le connecteur Crues 22 (api-maree.fr), les mêmes que ses réponses.
 * Son secours (modèle Open-Meteo Marine recalé sur l'annuaire SHOM) ne donne
 * pas de coefficient : « non disponible », jamais calculé ici.
 * L'annuaire du SHOM n'est pas en accès libre.
 */
import { apiMareeDays, CALAGE_PERROS, mareeDuConnecteur } from "@/lib/crues/tide-coeff";
import type { TideEvent, TidePack } from "@/lib/crues/types";
import { parisParts } from "@/lib/crues/time";
import { mareesConnecteur } from "./connecteur.server";
import { cached } from "./http";

const HARBOR = { name: "Perros-Guirec", lat: 48.825, lon: -3.44 };
const SOURCE = "Open-Meteo Marine recalé SHOM";
const COEFF_SOURCE = "api-maree.fr (harmoniques Ifremer / PREVIMER, CC BY)";
const NOTE =
  "Heures et hauteurs : modèle Open-Meteo Marine recalé sur l’annuaire SHOM de Perros-Guirec (contrôle du 29/12/2026 au 04/01/2027), " +
  `heures à ± ${CALAGE_PERROS.margeMin} min, cotes au-dessus du zéro des cartes à ± ${String(CALAGE_PERROS.margeM).replace(".", ",")} m.`;

const EMPTY: TidePack = {
  source: "marées non lues",
  harbor: HARBOR.name,
  note: NOTE,
  days: [],
  events: [],
  nextHigh: null,
  nextLow: null,
};

function addDays(date: string, n: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const NOTE_CONNECTEUR =
  "Heures et hauteurs calculées pour Perros-Guirec, au-dessus du zéro des cartes. Comparées à l’annuaire du Shom du 29/12/2026 au 01/01/2027 : " +
  "10 min d’écart au plus, pleines mers à 0,1 m près, basses mers jusqu’à 0,4 m trop basses.";

async function loadTidesConnecteur(): Promise<TidePack> {
  const m = await mareesConnecteur();
  const { events, highs, jours } = mareeDuConnecteur(m.ports.perros?.extrema ?? []);
  const today = parisParts().date;
  const modele = m.source !== "api-maree.fr";
  return assembler({
    source: modele ? SOURCE : "api-maree.fr",
    note: modele ? NOTE : NOTE_CONNECTEUR,
    events,
    highs,
    days: apiMareeDays(jours, Array.from({ length: 8 }, (_, i) => addDays(today, i))),
    coeffSource: highs.length ? COEFF_SOURCE : null,
    coeffError: highs.length ? null : "coefficients d’api-maree.fr non lus par le connecteur",
  });
}

function assembler(x: {
  source: string;
  note: string;
  events: TideEvent[];
  highs: Array<{ t: string; coeff: number }>;
  days: TidePack["days"];
  coeffSource: string | null;
  coeffError: string | null;
}): TidePack {
  const now = Date.now();
  const pick = (kind: TideEvent["kind"]) => {
    const e = x.events.find((e) => e.kind === kind && Date.parse(e.t) > now);
    return e ? { t: e.t, h: e.h } : null;
  };
  // Une lecture périmée ne doit pas laisser l'accueil sans prochaine marée.
  if (!pick("PM") || !pick("BM")) throw new Error("aucune marée à venir");
  return {
    ...x,
    harbor: HARBOR.name,
    events: x.events.filter((e) => Date.parse(e.t) > now - 6 * 3600_000),
    nextHigh: pick("PM"),
    nextLow: pick("BM"),
    highs: x.highs.filter((h) => Date.parse(h.t) > now - 12 * 3600_000),
  };
}

export async function loadTides(days = 8): Promise<TidePack> {
  const pack = await cached("tides-connecteur", 60 * 60 * 1000, loadTidesConnecteur).catch(() => EMPTY);
  const n = Number.isFinite(days) && days > 0 ? Math.min(days, pack.days.length) : pack.days.length;
  return { ...pack, days: pack.days.slice(0, n) };
}
