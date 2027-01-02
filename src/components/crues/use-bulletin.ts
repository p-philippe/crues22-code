/** Lecture du bulletin Crues 22, partagée par la page « Aujourd’hui » et son détail. */
import { useCallback, useEffect, useState } from "react";
import { RELECTURE_MS } from "@/lib/crues/horaires";
import type { SecoursMeteo } from "@/lib/crues/types";
import { useRelecture } from "./use-relecture";

export type Item = { id: string; niveau: "fort" | "moyen"; texte: string; source: string };

export type Bulletin = {
  at: string;
  /** Fin de la fenêtre de 72 h, en clair (« jeudi 31 décembre à 9 h 53 »). */
  jusqua?: string;
  etat: "calme" | "inconnu" | "attention" | "vigilance";
  titre: string;
  points: Item[];
  surveiller: Item[];
  calme: string | null;
  angles: string;
  text: string;
  sources?: {
    hauteurs: string | null;
    vigilance: string | null;
    bulletin: string | null;
    meteo?: string | null;
    meteo_secours?: SecoursMeteo | null;
  };
};

export const ETAT: Record<Bulletin["etat"], { label: string; bar: string; chip: string }> = {
  calme: { label: "Calme", bar: "border-l-vigi-0", chip: "bg-vigi-0 text-white" },
  attention: { label: "Attention", bar: "border-l-vigi-1", chip: "bg-vigi-1 text-fg" },
  vigilance: { label: "À suivre de près", bar: "border-l-alert", chip: "bg-alert text-white" },
  inconnu: { label: "Inconnue", bar: "border-l-muted", chip: "bg-muted text-white" },
};

/** Lecture du bulletin (/api/situation), relue toutes les 5 min : partagée par la page « Aujourd’hui ». */
export function useBulletin() {
  const [data, setData] = useState<Bulletin | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [nextAt, setNextAt] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setNextAt(Date.now() + RELECTURE_MS);
    try {
      const res = await fetch("/api/situation");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setData((await res.json()) as Bulletin);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);
  useRelecture(nextAt, load);

  const copy = async () => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("copie refusée par le navigateur");
    }
  };

  return { data, error, loading, copied, nextAt, load, copy };
}
