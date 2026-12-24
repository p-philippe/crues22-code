import { create } from "zustand";
import type {
  HydroSnapshot,
  JournalEvent,
  MapOverlay,
  MeteoPackItem,
  PrevisionsPack,
  SoilPackItem,
  TabId,
  TidePack,
  Vigilance,
} from "./types";
import {
  bustMeteo,
  fetchHydro,
  fetchMeteo,
  fetchPrevisions,
  fetchSols,
  fetchTides,
  fetchVigilance,
  journalDiff,
} from "./client";
import { RELECTURE_MS } from "./horaires";
import { parisHourIso, soilsCurrent } from "./time";

const JOURNAL_KEY = "v22-journal";
/**
 * Dernières valeurs lues (hauteurs, vigilance, météo, sols, marées), gardées
 * dans le navigateur : à la visite suivante, elles s'affichent d'emblée, datées,
 * pendant la relecture, au lieu d'une carte vide. Jamais une source : chaque
 * valeur garde sa propre heure, et la relecture la remplace.
 */
const LAST_KEY = "v22-dernieres-valeurs";

type LastValues = Partial<
  Pick<AppState, "snapshot" | "vigilance" | "meteo" | "meteoAt" | "sols" | "tides">
>;

function saveLast() {
  const { snapshot, vigilance, meteo, meteoAt, sols, tides } = useApp.getState();
  const last: LastValues = { snapshot, vigilance, meteoAt, tides };
  // Une liste vide (lecture en échec) n'écrase pas la dernière bonne.
  if (meteo?.length) last.meteo = meteo;
  if (sols?.length) last.sols = sols;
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
  /** Heure de lecture d'Open-Meteo (ISO). */
  meteoAt: string | null;
  /** Pourquoi la météo ou les sols manquent (Open-Meteo en 429, etc.). */
  meteoError: string | null;
  sols: SoilPackItem[] | null;
  solsError: string | null;
  tides: TidePack | null;
  forecasts: PrevisionsPack | null;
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
  tab: "carte",
  setTab: (tab) => set(get().tab === tab ? { tab } : { tab, selected: null }),
  showOnMap: () => set({ tab: "carte" }),
  selected: null,
  setSelected: (selected) => {
    set({ selected });
    if (selected && !get().forecasts) {
      void fetchPrevisions().then((forecasts) => set({ forecasts }));
    }
  },
  loading: false,
  nextAt: null,
  error: null,
  snapshot: null,
  vigilance: null,
  meteo: null,
  meteoAt: null,
  meteoError: null,
  sols: null,
  solsError: null,
  tides: null,
  forecasts: null,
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
  },
  rainDay: null,
  setRainDay: (rainDay) => set({ rainDay }),
  refresh: async () => {
    set({ loading: true, error: null, nextAt: Date.now() + RELECTURE_MS });
    bustMeteo();
    const now = parisHourIso();
    if (get().forecasts) {
      void fetchPrevisions().then((forecasts) => set({ forecasts }));
    }
    void Promise.allSettled([
      // Une lecture en échec garde les valeurs déjà affichées (datées) plutôt que rien.
      fetchMeteo()
        .then(({ meteo, at }) => {
          set({ meteo, meteoAt: at, meteoError: null });
          saveLast();
        })
        .catch((e: Error) =>
          set({ meteo: get().meteo?.length ? get().meteo : [], meteoError: e.message }),
        ),
      fetchSols(now)
        .then((sols) => {
          set({ sols, solsError: null });
          saveLast();
        })
        .catch((e: Error) => {
          // Sols gardés seulement s'ils restent actuels (3 h au plus).
          const kept = get().sols;
          set({ sols: kept?.length && soilsCurrent(kept, now) ? kept : [], solsError: e.message });
        }),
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
  const next: LastValues = {};
  if (!cur.snapshot && last.snapshot?.observations) next.snapshot = last.snapshot;
  if (!cur.vigilance && last.vigilance?.troncons) next.vigilance = last.vigilance;
  if (!cur.meteo && last.meteo?.length) {
    next.meteo = last.meteo;
    next.meteoAt = last.meteoAt ?? null;
  }
  // Sols de plus de 3 h jamais montrés comme actuels (règle de la recette du 1er déc.).
  if (!cur.sols && last.sols?.length && soilsCurrent(last.sols, parisHourIso()))
    next.sols = last.sols;
  if (!cur.tides && last.tides) next.tides = last.tides;
  useApp.setState(next);
}
