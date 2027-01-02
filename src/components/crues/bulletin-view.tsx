/**
 * Bulletin Crues 22 : court, il ne répète pas la carte. Points sensibles,
 * évolutions à surveiller d'ici 72 h, et ce qui n'est pas vu. Texte composé
 * côté serveur (/api/situation, src/lib/crues/bulletin.mjs), affiché tel quel.
 */
import { Check, Copy, RefreshCw } from "lucide-react";
import { twMerge } from "tailwind-merge";
import { Button } from "@/components/ui/button";
import { clockParis } from "@/lib/crues/time";
import { calculsSecours } from "@/lib/crues/meteo-commune";
import { ETAT, type Item, type useBulletin } from "./use-bulletin";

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

export function BulletinView({ data, error, loading, copied, nextAt, load, copy }: ReturnType<typeof useBulletin>) {
  const etat = data ? ETAT[data.etat] : null;

  return (
    <div className="w-full">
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
            lecture (écart à la plus basse crue connue, pluie sur sol plein, pleine mer avec dépression) décrits
            dans le code du site.
          </p>
        </>
      )}
    </div>
  );
}
