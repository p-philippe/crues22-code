/**
 * Bulletin Crues 22 : court, il ne répète pas la carte. Points sensibles,
 * évolutions à surveiller d'ici 72 h, et ce qui n'est pas vu. Texte composé
 * côté serveur (/api/situation, src/lib/crues/bulletin.mjs), affiché tel quel.
 */
import { Check, Copy, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { twMerge } from "tailwind-merge";
import { Button } from "@/components/ui/button";
import { RELECTURE_MS } from "@/lib/crues/horaires";
import { clockParis } from "@/lib/crues/time";
import { calculsSecours } from "@/lib/crues/meteo-commune";
import type { SecoursMeteo } from "@/lib/crues/types";
import { useRelecture } from "./use-relecture";

type Item = { id: string; niveau: "fort" | "moyen"; texte: string; source: string };
type Bulletin = {
  at: string;
  /** Fin de la fenêtre de 72 h, en clair (« jeudi 31 décembre à 9 h 53 »). */
  jusqua?: string;
  etat: "calme" | "attention" | "vigilance";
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

const ETAT: Record<Bulletin["etat"], { label: string; bar: string; chip: string }> = {
  calme: { label: "Calme", bar: "border-l-vigi-0", chip: "bg-vigi-0 text-white" },
  attention: { label: "Attention", bar: "border-l-vigi-1", chip: "bg-vigi-1 text-fg" },
  vigilance: { label: "À suivre de près", bar: "border-l-alert", chip: "bg-alert text-white" },
};

function Items({ title, items }: { title: string; items: Item[] }) {
  if (!items.length) return null;
  return (
    <section className="mt-4">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{title}</h3>
      <ul className="mt-2 space-y-2">
        {items.map((p) => (
          <li
            key={p.id}
            className={twMerge(
              "rounded-xl border border-border border-l-4 bg-surface px-4 py-3",
              p.niveau === "fort" ? "border-l-alert" : "border-l-warn",
            )}
          >
            <p className="text-sm leading-relaxed text-fg [overflow-wrap:anywhere]">{p.texte}</p>
            <p className="mt-1 text-xs text-muted">Source : {p.source}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function BulletinView() {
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

  const etat = data ? ETAT[data.etat] : null;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-navy">Bulletin Crues 22</h2>
          <p className="mt-0.5 text-sm text-muted">
            {data
              ? `Lu à ${clockParis(new Date(data.at))}${
                  nextAt ? `, prochaine relecture à ${clockParis(new Date(nextAt))}` : ""
                } · points sensibles et évolutions jusqu’au ${data.jusqua ?? "72 h plus tard"}${
                  data.sources?.meteo_secours
                    ? ` · pluie de Météo-France en direct, secours d’Open-Meteo (${calculsSecours(data.sources.meteo_secours)}, heure de Paris)`
                    : data.sources?.meteo
                      ? ` · pluie Météo-France (via Open-Meteo) lue à ${clockParis(new Date(data.sources.meteo))}`
                      : ""
                }`
              : "Lecture des sources…"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading} aria-label="Relire">
            <RefreshCw className={loading ? "size-4 animate-spin" : "size-4"} />
            <span className="max-[380px]:sr-only">Relire</span>
          </Button>
          <Button variant="primary" size="sm" onClick={() => void copy()} disabled={!data}>
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? "Copié" : "Copier"}
          </Button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-alert/30 bg-[#fdecec] px-3 py-2 text-sm text-fg">
          Bulletin non lu — {error}
          {data ? " · le texte ci-dessous est celui de la lecture précédente." : ""}
        </p>
      )}

      {data && etat && (
        <>
          <div className={twMerge("mt-4 rounded-xl border border-border border-l-4 bg-surface px-4 py-3", etat.bar)}>
            <span className={twMerge("inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold", etat.chip)}>
              {etat.label}
            </span>
            <p className="mt-2 text-base font-semibold leading-snug text-fg">{data.titre}</p>
            {data.calme && <p className="mt-1.5 text-sm leading-relaxed text-muted">{data.calme}</p>}
          </div>

          <Items title="Points sensibles" items={data.points} />
          <Items
            title={data.jusqua ? `À surveiller d’ici ${data.jusqua}` : "À surveiller d’ici 72 h"}
            items={data.surveiller}
          />

          <p className="mt-4 text-sm leading-relaxed text-muted">
            <span className="font-semibold text-fg">Non vu : </span>
            {data.angles}
          </p>
          <p className="mt-3 text-xs text-muted">
            Aide à la lecture, pas une décision : la vigilance officielle reste celle de Vigicrues. Repères de
            lecture (écart à S1, pluie sur sol plein, pleine mer avec dépression) décrits dans le code du site.
          </p>
        </>
      )}
    </div>
  );
}
