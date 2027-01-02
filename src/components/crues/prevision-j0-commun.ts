/**
 * Lecture et mots de la prévision 48 h, partagés entre son détail, la page
 * « Aujourd’hui » et l'onglet Rivières.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fmtM } from "@/lib/crues/format";
import { relecturePrevision } from "@/lib/crues/horaires";
import type {
  Hauteur,
  PrevisionJ0Pack,
  StationJ0,
  VigiPrevision,
} from "@/lib/server/prevision-j0.server";
import { useRelecture } from "./use-relecture";

export type Jour = "demain" | "apresDemain";

export type Classe = {
  key: string;
  label: string;
  phrase: string;
  range: string;
  fill: string;
  text: string;
  min: number;
};

export const CLASSES: Classe[] = [
  {
    key: "faible",
    label: "Faible",
    phrase: "risque faible",
    range: "moins d’1 chance sur 10",
    fill: "#dfe3ea",
    text: "#3b4754",
    min: 0,
  },
  {
    key: "possible",
    label: "Possible",
    phrase: "rivière très haute possible",
    range: "1 à 3 chances sur 10",
    fill: "#c4b5fd",
    text: "#2e1065",
    min: 0.1,
  },
  {
    key: "alerte",
    label: "Élevé",
    phrase: "risque élevé",
    range: "3 à 5 chances sur 10",
    fill: "#8b5cf6",
    text: "#ffffff",
    min: 0.3,
  },
  {
    key: "forte",
    label: "Très élevé",
    phrase: "risque très élevé",
    range: "plus d’1 chance sur 2",
    fill: "#4c1d95",
    text: "#ffffff",
    min: 0.5,
  },
];

export const classeOf = (p: number | null | undefined) =>
  p == null ? null : [...CLASSES].reverse().find((c) => p >= c.min)!;

export const echeanceOf = (s: StationJ0, j: Jour) => (j === "demain" ? s.demain : s.apresDemain);

export const probaOf = (s: StationJ0, j: Jour) => echeanceOf(s, j)?.probabilite ?? null;

/** « 0,68 m », « plus de 1,85 m », « moins de 0,10 m », ou null. */
export function hauteurMot(h: Hauteur | null | undefined) {
  if (!h) return null;
  if (h.m != null) return fmtM(h.m);
  if (h.auMoins != null) return `plus de ${fmtM(h.auMoins)}`;
  if (h.moinsDe != null) return `moins de ${fmtM(h.moinsDe)}`;
  return null;
}

export function vigiKind(v: VigiPrevision | null | undefined) {
  switch (v?.statut) {
    case "prevision_en_cours":
      return "en_cours";
    case "prevision_echue":
      return "echue";
    case "aucune_prevision_en_cours":
      return "rien";
    case "station_sans_prevision":
      return "sans";
    default:
      return "non_lue";
  }
}

export function usePrevision() {
  const [data, setData] = useState<PrevisionJ0Pack | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [nextAt, setNextAt] = useState<number | null>(null);
  const emission = useRef("");
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/prevision-j0");
      const body = (await res.json()) as PrevisionJ0Pack & { error?: string };
      if (!res.ok || body.error) throw new Error(body.error ?? `HTTP ${res.status}`);
      setData(body);
      emission.current = body.emission;
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      // Le matin, page ouverte avec la prévision de la veille : celle du jour
      // arrive sans attendre la demi-heure.
      setNextAt(relecturePrevision(emission.current));
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  useRelecture(nextAt, load);
  // Prévisions officielles Vigicrues, lues avec la prévision de chaque station ;
  // une station dont Vigicrues n'a pas répondu reste « non lue ».
  const vigi = useMemo(
    () =>
      Object.fromEntries(
        (data?.stations ?? [])
          .filter((s) => s.vigicrues && s.vigicrues.statut !== "indisponible")
          .map((s) => [s.code, s.vigicrues]),
      ) as Record<string, VigiPrevision | null>,
    [data],
  );
  return { data, vigi, error, loading, load, nextAt };
}

/** Risque d'un jour en une ligne, pour la tuile de la prévision et la page « Aujourd'hui ». */
export function resumeRisque(stations: StationJ0[], jour: Jour, seuil: number) {
  const tri = [...stations].sort((x, y) => (probaOf(y, jour) ?? -1) - (probaOf(x, jour) ?? -1));
  const eleve = tri.filter((s) => (probaOf(s, jour) ?? 0) >= seuil);
  const possible = tri.filter((s) => (probaOf(s, jour) ?? 0) >= 0.1);
  const inconnues = tri.filter((s) => probaOf(s, jour) == null).length;
  const liste = (eleve.length ? eleve : possible).slice(0, 3);
  const n = eleve.length || possible.length;
  const titre = eleve.length
    ? `Risque élevé : ${eleve.length} station${eleve.length > 1 ? "s" : ""}`
    : possible.length
      ? `Risque possible : ${possible.length} station${possible.length > 1 ? "s" : ""}`
      : inconnues === tri.length
        ? "Risque non calculé"
        : "Risque faible partout";
  return { eleve, possible, liste, n, titre, inconnues };
}
