/**
 * Page « Aujourd’hui » : d'abord « y a-t-il un danger ? » (vigilance, bulletin),
 * puis demain et après-demain, la carte, et le détail à la demande.
 */
import { ChevronDown, ExternalLink } from "lucide-react";
import { useState } from "react";
import { twMerge } from "tailwind-merge";
import { maxLevel } from "@/lib/crues/colors";
import { prochainBulletin } from "@/lib/crues/horaires";
import { useApp } from "@/lib/crues/store";
import { stampParis } from "@/lib/crues/time";
import type { VigiLevel } from "@/lib/crues/types";
import { LevelBadge } from "./badge";
import { BulletinView } from "./bulletin-view";
import { ETAT, useBulletin } from "./use-bulletin";
import { AProposDonnees, NoteStations } from "./etat-donnees";
import { MapView } from "./map-view";
import { STATION_BY_CODE } from "@/lib/crues/catalog";
import { resumeRisque, usePrevision, vigiKind } from "./prevision-j0-commun";

const VIGILANCE: Record<VigiLevel, string> = {
  [-1]: "non lue",
  0: "verte",
  1: "jaune",
  2: "orange",
  3: "rouge",
};

const jour = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric" })
    .format(new Date(`${iso}T12:00:00`))
    .replace(".", "");

function Situation() {
  const bulletin = useBulletin();
  const [ouvert, setOuvert] = useState(false);
  const vigilance = useApp((s) => s.vigilance);
  const snapshot = useApp((s) => s.snapshot);
  const level = vigilance
    ? vigilance.maxLevel
    : snapshot
      ? maxLevel(Object.values(snapshot.vigi).map((v) => v.level))
      : -1;
  const { data, error } = bulletin;
  // Une source non lue empêche de conclure au calme sans le dire.
  const incomplet = !!data && /non lu|non disponibles/.test(data.angles);
  return (
    <section
      aria-label="Situation"
      className={twMerge(
        "rounded-xl border border-border border-l-4 bg-surface px-4 py-3",
        data ? ETAT[data.etat].bar : "",
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">Vigilance {VIGILANCE[level]}</span>
        <LevelBadge level={level} />
        {data && data.etat !== "calme" && (
          <span className={twMerge("rounded-full px-2.5 py-0.5 text-xs font-semibold", ETAT[data.etat].chip)}>
            {ETAT[data.etat].label}
          </span>
        )}
      </div>
      {data ? (
        data.etat === "calme" ? (
          <>
            <h2 className="mt-2 text-2xl font-bold text-fg">Situation calme</h2>
            <p className="mt-1 text-sm text-muted">
              Rien dans les prévisions lues n’annonce de dégradation
              {data.jusqua ? ` d’ici ${data.jusqua}` : ""}.
            </p>
          </>
        ) : (
          <h2 className="mt-2 text-lg font-bold leading-snug text-fg">{data.titre}</h2>
        )
      ) : (
        <p className="mt-2 text-sm text-muted">
          {error ? `Bulletin non lu (${error}).` : "Lecture du bulletin…"}
        </p>
      )}
      {data && error && <p className="mt-1 text-sm text-warn">Dernière relecture en échec : {error}.</p>}
      {incomplet && (
        <p className="mt-1 text-sm text-warn">Des sources n’ont pas été lues : voir le bulletin.</p>
      )}
      {data && (
        <button
          type="button"
          aria-expanded={ouvert}
          onClick={() => setOuvert((o) => !o)}
          className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent"
        >
          {ouvert ? "Replier le bulletin" : "Lire tout le bulletin"}
          <ChevronDown className={twMerge("size-4", ouvert && "rotate-180")} />
        </button>
      )}
      {ouvert && <BulletinView {...bulletin} />}
    </section>
  );
}

function DeuxJours() {
  const { data, vigi, error } = usePrevision();
  const setSelected = useApp((s) => s.setSelected);
  if (!data) {
    return (
      <p className="text-sm text-muted">
        {error ? `Prévision indisponible pour le moment (${error}).` : "Lecture de la prévision…"}
      </p>
    );
  }
  const seuil = data.evaluation.annonces.seuil;
  const enCours = data.stations.filter((s) => vigiKind(vigi[s.code]) === "en_cours").length;
  const jours = (["demain", "apresDemain"] as const).map((k) => ({ k, r: resumeRisque(data.stations, k, seuil) }));
  // Les stations à regarder, à ouvrir d'un appui ; et les embouchures quand il y a quelque chose à y voir.
  const aVoir = [...new Set(jours.flatMap((j) => (j.r.eleve.length ? j.r.eleve : j.r.possible).map((s) => s.code)))];
  const embouchures = data.estuaires.filter(
    (e) => e.demain.facteurs.length > 0 || e.apresDemain.facteurs.length > 0,
  );
  return (
    <section aria-label="Demain et après-demain" className="space-y-1.5">
      <div className="grid grid-cols-2 gap-2">
        {jours.map(({ k, r }) => {
          return (
            <div
              key={k}
              className={twMerge(
                "rounded-xl border-2 px-3 py-2.5",
                r.eleve.length ? "border-[#8b5cf6] bg-[#f5f3ff]" : "border-border bg-surface",
              )}
            >
              <span className="block text-xs font-semibold uppercase tracking-wide text-[#5b21b6]">
                {k === "demain" ? "Demain" : "Après-demain"} ·{" "}
                {jour(k === "demain" ? data.jours.demain : data.jours.apres_demain)}
              </span>
              <span className="mt-1 block text-base font-bold leading-snug text-fg">{r.titre}</span>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted">Prévision expérimentale du risque de rivière très haute.</p>
      {aVoir.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {aVoir.map((code) => (
            <li key={code}>
              <button
                type="button"
                onClick={() => setSelected(code)}
                className="min-h-11 rounded-full border border-border bg-surface px-3.5 text-sm font-medium text-accent"
              >
                {STATION_BY_CODE[code]?.name ?? code} ›
              </button>
            </li>
          ))}
        </ul>
      )}
      {embouchures.length > 0 && (
        <p className="text-sm text-fg">
          <strong>Rivière et mer hautes à surveiller</strong> (expérimental, non évalué) :{" "}
          {embouchures
            .map((e) => {
              const quand = [
                e.demain.facteurs.length ? "demain" : "",
                e.apresDemain.facteurs.length ? "après-demain" : "",
              ].filter(Boolean);
              return `${e.nom} (${quand.join(" et ")})`;
            })
            .join(", ")}
          .
        </p>
      )}
      {data.releveAncien && <p className="text-xs font-semibold text-warn">{data.releveAncien}</p>}
      {enCours > 0 && (
        <p className="text-sm font-semibold text-[#1f4e8c]">
          Vigicrues prévoit une crue sur {enCours} station{enCours > 1 ? "s" : ""} : ses prévisions
          officielles priment.
        </p>
      )}
    </section>
  );
}

function BulletinVigicrues() {
  const v = useApp((s) => s.vigilance);
  if (!v) return <p className="text-sm text-muted">Lecture du bulletin Vigicrues…</p>;
  const prochain = prochainBulletin(v);
  return (
    <section aria-label="Bulletin Vigicrues" className="rounded-xl border border-border bg-surface px-4 py-3 text-sm">
      <h3 className="font-semibold text-fg">
        {v.bulletinAt ? `Bulletin Vigicrues du ${stampParis(new Date(v.bulletinAt))}` : "Bulletin Vigicrues (heure non lue)"}
      </h3>
      <p className="mt-1 leading-snug text-fg">{v.text}</p>
      {prochain && <p className="mt-1 text-xs text-muted">{prochain}</p>}
      <a
        href="https://www.vigicrues.gouv.fr/bulletin_local/8"
        target="_blank"
        rel="noreferrer"
        className="mt-1 inline-flex items-center gap-1 text-accent underline underline-offset-2"
      >
        bulletin complet <ExternalLink className="size-3" />
      </a>
    </section>
  );
}

export function AccueilView() {
  const setTab = useApp((s) => s.setTab);
  return (
    <div className="mx-auto grid w-full max-w-6xl content-start gap-3 px-3 py-3 md:grid-cols-2 md:px-4 md:py-4">
      <div className="space-y-3">
        <Situation />
        <DeuxJours />
      </div>
      <div className="space-y-3">
        <div className="relative h-56 overflow-hidden rounded-xl border border-border md:h-80">
          <div inert className="absolute inset-0">
            <MapView apercu />
          </div>
          <button
            type="button"
            onClick={() => setTab("carte")}
            aria-label="Ouvrir la carte"
            className="absolute inset-0 z-10 flex items-end justify-end p-2.5"
          >
            <span className="rounded-full border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-fg shadow">
              Ouvrir la carte ›
            </span>
          </button>
        </div>
        <NoteStations />
        <BulletinVigicrues />
        <AProposDonnees />
      </div>
    </div>
  );
}
