import { create } from "zustand";
import type {
  CarteCommunes,
  HydroSnapshot,
  JournalEvent,
  MapOverlay,
  MeteoPackItem,
  ModelPack,
  PluieMesureePack,
  PrevisionsPack,
  SecoursMeteo,
  SolSecteur,
  SurcotePack,
  TabId,
  TidePack,
  Vigilance,
} from "./types";
import {
  bustMeteo,
  fetchHydro,
  fetchMeteo,
  fetchPluieMesuree,
  fetchPrevisionHoraire,
  fetchPrevisions,
  fetchSols,
  fetchSurcote,
  fetchTides,
  fetchVigilance,
  journalDiff,
} from "./client";
import { RELECTURE_MS } from "./horaires";

const JOURNAL_KEY = "v22-journal";
/**
 * Dernières valeurs lues (hauteurs, vigilance, météo, marées), gardées
 * dans le navigateur : à la visite suivante, elles s'affichent d'emblée, datées,
 * pendant la relecture, au lieu d'une carte vide. Jamais une source : chaque
 * valeur garde sa propre heure, et la relecture la remplace.
 */
const LAST_KEY = "v22-dernieres-valeurs";

type LastValues = Partial<
  Pick<AppState, "snapshot" | "vigilance" | "meteo" | "meteoAt" | "tides">
> & {
  /** false pour Open-Meteo : une valeur nulle ne serait pas enregistrée. */
  meteoSecours?: SecoursMeteo | false;
};

function saveLast() {
  const { snapshot, vigilance, meteo, meteoAt, meteoSecours, tides } = useApp.getState();
  const last: LastValues = { snapshot, vigilance, meteoAt, tides };
  // Une liste vide (lecture en échec) n'écrase pas la dernière bonne.
  // La source va avec : `meteoSecours` vaut null pour Open-Meteo.
  if (meteo?.length) Object.assign(last, { meteo, meteoSecours: meteoSecours ?? false });
  try {
    const prev = JSON.parse(localStorage.getItem(LAST_KEY) ?? "{}") as LastValues;
    localStorage.setItem(
      LAST_KEY,
      JSON.stringify({
        ...prev,
        ...Object.fromEntries(Object.entries(last).filter(([, v]) => v != null)),
      }),
    );
  } catch {
    /* stockage indisponible ou plein : rien à garder */
  }
}
/** Relectures enchaînées après une réponse ancienne du serveur (3 au plus). */
let rereads = 0;
/** Nouveaux essais après un échec sans aucune hauteur à montrer (5 au plus, toutes les 30 s). */
let failRetries = 0;

function readJournal(): JournalEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(JOURNAL_KEY);
    return raw ? (JSON.parse(raw) as JournalEvent[]) : [];
  } catch {
    return [];
  }
}

type AppState = {
  tab: TabId;
  /** Changer d'onglet ferme la fiche station (elle resterait ouverte derrière). */
  setTab: (tab: TabId) => void;
  /** Onglet « Pluie et sols » : carte affichée ; revient à la pluie à chaque ouverture de l'onglet. */
  carteCommunes: CarteCommunes;
  setCarteCommunes: (v: CarteCommunes) => void;
  /** Webcams, ouvertes depuis le bouton « Couches » de la Carte. */
  webcams: boolean;
  setWebcams: (v: boolean) => void;
  /** « Voir sur la carte » : onglet Carte, fiche gardée ouverte. */
  showOnMap: () => void;
  selected: string | null;
  setSelected: (code: string | null) => void;
  loading: boolean;
  /** Heure (ms) de la prochaine relecture automatique, affichée au visiteur et tenue par AppShell. */
  nextAt: number | null;
  error: string | null;
  snapshot: HydroSnapshot | null;
  vigilance: Vigilance | null;
  meteo: MeteoPackItem[] | null;
  /** Heure de lecture de la prévision (ISO). */
  meteoAt: string | null;
  /** Non nul quand la pluie prévue vient du secours Météo-France (Open-Meteo injoignable). */
  meteoSecours: SecoursMeteo | null;
  /** Pourquoi la météo manque (Open-Meteo en 429, etc.). */
  meteoError: string | null;
  /** Pluie tombée aux pluviomètres (Météo-France) ; null = pas encore lue. */
  pluieMesuree: PluieMesureePack | null;
  /** Indice des sols Météo-France (SIM2) aux villes des secteurs ; [] = non lu, null = en lecture. */
  sols: SolSecteur[] | null;
  tides: TidePack | null;
  forecasts: PrevisionsPack | null;
  /** Prévision expérimentale Crues 22 des stations sans prévision Vigicrues. */
  modelForecasts: ModelPack | null;
  /** Surcote du modèle du Shom, lue à l'ouverture de la couche « Surcote ». */
  surcote: SurcotePack | null;
  journal: JournalEvent[];
  radar: boolean;
  setRadar: (v: boolean) => void;
  /** Couche des zones d'aléa des PPR (public/ppr/zones.json). */
  showPpr: boolean;
  setShowPpr: (v: boolean) => void;
  showTides: boolean;
  setShowTides: (v: boolean) => void;
  mapOverlay: MapOverlay;
  setMapOverlay: (v: MapOverlay) => void;
  rainDay: string | null;
  setRainDay: (v: string | null) => void;
  refresh: () => Promise<void>;
};

export const useApp = create<AppState>((set, get) => ({
  tab: "accueil",
  setTab: (tab) =>
    set(
      get().tab === tab
        ? { tab, webcams: false }
        : { tab, selected: null, webcams: false, carteCommunes: "pluie" },
    ),
  carteCommunes: "pluie",
  setCarteCommunes: (carteCommunes) => set({ carteCommunes }),
  webcams: false,
  setWebcams: (webcams) => set(webcams ? { webcams, selected: null } : { webcams }),
  showOnMap: () => set({ tab: "carte", webcams: false }),
  selected: null,
  setSelected: (selected) => {
    set({ selected });
    if (selected && !get().forecasts) {
      void fetchPrevisions().then((forecasts) => set({ forecasts }));
    }
    if (selected && !get().modelForecasts) {
      void fetchPrevisionHoraire().then((modelForecasts) => set({ modelForecasts }));
    }
  },
  loading: false,
  nextAt: null,
  error: null,
  snapshot: null,
  vigilance: null,
  meteo: null,
  meteoAt: null,
  meteoSecours: null,
  meteoError: null,
  pluieMesuree: null,
  sols: null,
  tides: null,
  forecasts: null,
  modelForecasts: null,
  surcote: null,
  journal: [],
  radar: false,
  setRadar: (radar) => set({ radar }),
  showPpr: false,
  setShowPpr: (showPpr) => set({ showPpr }),
  showTides: false,
  setShowTides: (showTides) => set({ showTides }),
  mapOverlay: "none",
  setMapOverlay: (next) => {
    const overlay = get().mapOverlay === next ? "none" : next;
    set({ mapOverlay: overlay });
    if (overlay === "previsions" && !get().forecasts) {
      void fetchPrevisions().then((forecasts) => set({ forecasts }));
    }
    if (overlay === "previsions" && !get().modelForecasts) {
      void fetchPrevisionHoraire().then((modelForecasts) => set({ modelForecasts }));
    }
    if (overlay === "surcote" && !get().surcote) {
      void fetchSurcote().then((surcote) => set({ surcote }));
    }
  },
  rainDay: null,
  setRainDay: (rainDay) => set({ rainDay }),
  refresh: async () => {
    set({ loading: true, error: null, nextAt: Date.now() + RELECTURE_MS });
    bustMeteo();
    if (get().forecasts) {
      void fetchPrevisions().then((forecasts) => set({ forecasts }));
    }
    if (get().modelForecasts) {
      void fetchPrevisionHoraire().then((modelForecasts) => set({ modelForecasts }));
    }
    // Lue d'emblée (gardée 30 min côté serveur) : le bouton « Surcote » dit
    // tout de suite la surcote du Shom, pas celle de la pression seule.
    void fetchSurcote().then((surcote) => set({ surcote }));
    // Une lecture en échec garde les mesures déjà affichées : chacune porte son heure.
    void fetchPluieMesuree().then((p) => {
      if (p.lu || !get().pluieMesuree?.lu) set({ pluieMesuree: p });
    });
    void Promise.allSettled([
      // Une lecture en échec garde les valeurs déjà affichées (datées) plutôt que rien.
      fetchMeteo()
        .then(({ meteo, at, secours, ensuite }) => {
          set({ meteo, meteoAt: at, meteoSecours: secours, meteoError: null });
          saveLast();
          // Secours affiché : Open-Meteo lu en direct le remplace s'il répond.
          ensuite
            ?.then((d) => {
              set({ meteo: d.meteo, meteoAt: d.at, meteoSecours: null });
              saveLast();
            })
            .catch(() => undefined);
        })
        .catch((e: Error) =>
          set({ meteo: get().meteo?.length ? get().meteo : [], meteoError: e.message }),
        ),
      fetchSols().then((lus) => set({ sols: lus.length ? lus : (get().sols ?? []) })),
      fetchTides()
        .then((tides) => {
          set({ tides });
          saveLast();
        })
        .catch(() => {}),
      fetchVigilance()
        .then((vigilance) => {
          set({ vigilance });
          saveLast();
        })
        .catch(() => {}),
    ]);
    try {
      const snapshot = await fetchHydro();
      const journal = [...journalDiff(get().snapshot, snapshot), ...get().journal].slice(
        0,
        200,
      );
      set({ snapshot, journal, loading: false });
      failRetries = 0;
      saveLast();
      try {
        localStorage.setItem(JOURNAL_KEY, JSON.stringify(journal));
      } catch {
        /* ignore */
      }
      // Le CDN peut servir une lecture périmée pendant qu'il la recalcule :
      // on la montre tout de suite (elle est datée), puis on relit une fois.
      // Le serveur a pu resservir une lecture ancienne pendant qu'il la
      // recalcule (Hub'Eau met 10 à 30 s) : on relit jusqu'à 3 fois, 20 s après.
      const vig = get().vigilance;
      const meteoAt = get().meteoAt;
      const staleMs = Math.max(
        Date.now() - Date.parse(snapshot.fetchedAt),
        // La vigilance relue plus de 5 min avant compte aussi (elle a son propre cache).
        vig ? Date.now() - Date.parse(vig.lu) - 150_000 : 0,
        // Météo : paquet de plus de 10 min (cache serveur 2 min, CDN 5 min).
        meteoAt ? Date.now() - Date.parse(meteoAt) - 450_000 : 0,
      );
      if (staleMs <= 150_000) rereads = 0;
      else if (rereads < 3) {
        rereads += 1;
        set({ nextAt: Date.now() + 20_000 });
      }
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : "Chargement impossible",
      });
      // Rien à montrer (premier passage, aucune valeur gardée) : on relit sans
      // attendre la relecture des 5 min, c'est le cas d'une panne pendant une crue.
      if (!get().snapshot && failRetries < 5) {
        failRetries += 1;
        set({ nextAt: Date.now() + 30_000 });
      }
    }
  },
}));

export function hydrateJournal() {
  useApp.setState({ journal: readJournal() });
}

/** Au chargement : dernières valeurs du navigateur, affichées (datées) pendant la relecture. */
export function hydrateLast() {
  let last: LastValues;
  try {
    last = JSON.parse(localStorage.getItem(LAST_KEY) ?? "{}") as LastValues;
  } catch {
    return;
  }
  const cur = useApp.getState();
  const next: Partial<AppState> = {};
  if (!cur.snapshot && last.snapshot?.observations) next.snapshot = last.snapshot;
  if (!cur.vigilance && last.vigilance?.troncons) next.vigilance = last.vigilance;
  if (!cur.meteo && last.meteo?.length) {
    next.meteo = last.meteo;
    next.meteoAt = last.meteoAt ?? null;
    next.meteoSecours = last.meteoSecours || null;
  }
  if (!cur.tides && last.tides) next.tides = last.tides;
  useApp.setState(next);
}
