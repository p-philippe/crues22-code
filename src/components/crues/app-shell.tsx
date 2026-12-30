import { BookOpen, ExternalLink, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import { STATIONS } from "@/lib/crues/catalog";
import { isFresh, isShown, stationLevel } from "@/lib/crues/client";
import { maxLevel, VIGI_LABEL } from "@/lib/crues/colors";
import { hydrateJournal, hydrateLast, useApp } from "@/lib/crues/store";
import { prochainBulletin } from "@/lib/crues/horaires";
import { clockParis, whenParis } from "@/lib/crues/time";
import type { AlertCard, TabId, VigiLevel } from "@/lib/crues/types";
import { AvisButton } from "./avis";
import { LevelBadge } from "./badge";
import { BulletinView } from "./bulletin-view";
import { MapView } from "./map-view";
import { MeteoCarteView } from "./meteo-carte-view";
import { SolsCarteView } from "./sols-carte-view";
import { MapOverlays } from "./overlays";
import { PrevisionJ0View } from "./prevision-j0-view";
import { StationSheet } from "./station-sheet";
import { StationsView } from "./stations-view";
import { useRelecture } from "./use-relecture";
import { WebcamsView } from "./webcams-view";

const TABS: { id: TabId; label: string }[] = [
  { id: "carte", label: "Carte" },
  { id: "stations", label: "Stations" },
  { id: "journal", label: "Bulletin" },
  { id: "previsions48", label: "Prévision 48 h" },
  { id: "meteo", label: "Météo" },
  { id: "sols", label: "Sols" },
  { id: "webcams", label: "Webcams" },
];

/**
 * Au-delà, la lecture affichée est signalée comme ancienne : relecture toutes
 * les 5 min + 1 min de cache CDN, avec une marge.
 */
const SNAPSHOT_OLD_MS = 7 * 60_000;

/**
 * Zone défilante d'un onglet : atteignable au clavier (flèches, page suivante)
 * même quand elle ne contient aucun élément focalisable (onglet Notice, par exemple).
 */
const SCROLL_REGION = {
  role: "region",
  tabIndex: 0,
  className:
    "h-full overflow-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60",
} as const;

function shortStamp(iso: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(new Date(iso))
    .replace(" ", " à ")
    .replace(":", "h");
}

const LEVEL_PILL: Record<VigiLevel, string> = {
  [-1]: "bg-white/15 text-white",
  0: "bg-vigi-0 text-white",
  1: "bg-vigi-1 text-fg",
  2: "bg-vigi-2 text-white",
  3: "bg-vigi-3 text-white",
};

const VIGILANCE_ADJ: Record<0 | 1 | 2 | 3, string> = {
  0: "verte",
  1: "jaune",
  2: "orange",
  3: "rouge",
};

/** Niveau maximal du département, dans le bandeau. */
function LevelPill({ level }: { level: VigiLevel }) {
  return (
    <span
      className={twMerge(
        "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-semibold",
        LEVEL_PILL[level],
      )}
      title="Niveau de vigilance crues le plus élevé sur les tronçons du 22 (Vigicrues)"
    >
      {/* « Vigilance verte » sur grand écran, « Vert » sur mobile. */}
      <span className="hidden sm:inline">
        {level < 0 ? "Vigilance non lue" : `Vigilance ${VIGILANCE_ADJ[level as 0 | 1 | 2 | 3]}`}
      </span>
      <span className="sm:hidden">{level < 0 ? "Non lue" : VIGI_LABEL[level]}</span>
    </span>
  );
}

function BulletinLine() {
  const v = useApp((s) => s.vigilance);
  const [open, setOpen] = useState(false);
  if (!v) {
    return <p className="mt-2 text-sm text-white/70">Lecture du bulletin Vigicrues…</p>;
  }
  const prochain = prochainBulletin(v);
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={() => setOpen((o) => !o)}
      title={v.source}
      // 44 px de haut au moins (cible tactile) : le bouton prend la marge du
      // bandeau (-mb-3) au lieu d'agrandir l'en-tête.
      className="-mb-3 mt-0 block min-h-11 w-full max-w-3xl py-3 text-left text-sm leading-snug text-white/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
    >
      <span
        className={twMerge(
          "block",
          // Un commentaire de crue peut être long : 1 ligne sur mobile, 2 sur
          // grand écran ; un appui le déplie.
          open ? "" : "line-clamp-1 md:line-clamp-2",
        )}
      >
        <span className="font-semibold text-white">
          {v.bulletinAt
            ? `Bulletin Vigicrues ${shortStamp(v.bulletinAt)}`
            : "Heure du bulletin non lue"}
        </span>{" "}
        · {v.text}
      </span>
      {prochain && <span className="block text-xs text-white/70">{prochain}</span>}
      {open && (
        <a
          href="https://www.vigicrues.gouv.fr/bulletin_local/8"
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="ml-2 inline-flex items-center gap-1 text-white underline underline-offset-2"
        >
          bulletin complet <ExternalLink className="size-3" />
        </a>
      )}
    </button>
  );
}

function AlertsBanner() {
  const v = useApp((s) => s.vigilance);
  if (!v) return null;
  const rows = [
    { label: "APIC (Météo-France)", card: v.apic },
    { label: "Vigicrues Flash", card: v.flash },
  ].filter((r) => (r.card.count ?? 0) > 0);
  if (!rows.length) return null;
  return (
    <div role="alert" className="border-b border-vigi-2/40 bg-[#fff4e8] px-4 py-2 text-sm text-fg">
      {rows.map((r) => (
        <p key={r.label}>
          <strong>{r.label}</strong> · {r.card.count} commune{(r.card.count ?? 0) > 1 ? "s" : ""}
          {r.card.communes.length ? ` : ${r.card.communes.join(", ")}` : ""}
          {r.card.echeance ? ` — échéance ${r.card.echeance}` : ""}
        </p>
      ))}
    </div>
  );
}

/**
 * Heure de Paris, affichée après le montage et tenue à jour (rendue côté
 * serveur, elle provoquait une erreur d'hydratation au changement de minute).
 */
function useClock() {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setNow(clockParis());
    tick();
    const id = window.setInterval(tick, 20_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

function AlertCount({ label, card }: { label: string; card: AlertCard }) {
  const n = card.count;
  return (
    <span
      className={twMerge(
        "inline-flex items-center gap-1",
        n != null && n > 0 ? "font-semibold text-alert" : "",
      )}
      title={
        card.echeance
          ? `Échéance ${card.echeance}${card.ancienne ? " (carte ancienne)" : ""}`
          : undefined
      }
    >
      {label} <span className="tabular-nums">{n == null ? "n.d." : n}</span>
    </span>
  );
}

/** Décompte des stations ; les pastilles servent aussi de légende à la carte. */
function StatusBar() {
  const snapshot = useApp((s) => s.snapshot);
  const vigilance = useApp((s) => s.vigilance);
  const nextAt = useApp((s) => s.nextAt);
  const now = Date.now();
  const fresh = STATIONS.filter((s) => isFresh(snapshot?.observations[s.code], now)).length;
  const shown = STATIONS.filter((s) => isShown(snapshot?.observations[s.code], now)).length;
  // Dernière mesure publiée par Hub'Eau, toutes stations : dit le retard du service.
  const lastObs = Math.max(
    ...STATIONS.map((s) => Date.parse(snapshot?.observations[s.code]?.date ?? "") || 0),
  );
  const hors = STATIONS.filter((s) => !s.troncon).length;
  const counts = [0, 1, 2, 3].map(
    (lvl) =>
      STATIONS.filter((s) => s.troncon && stationLevel(s, snapshot, vigilance) === lvl).length,
  );
  return (
    <div className="fade-right scrollbar-none flex items-center gap-x-4 overflow-x-auto whitespace-nowrap px-4 py-2 text-xs text-muted md:[mask-image:none]">
      <span
        className="font-semibold text-fg tabular-nums"
        title="Stations avec une mesure de moins de 2 h"
      >
        {snapshot ? `${fresh}/${STATIONS.length} stations à jour` : `—/${STATIONS.length} stations`}
      </span>
      {snapshot && nextAt && (
        <span
          className="tabular-nums"
          title="Hauteurs lues par le site, puis prochaine relecture automatique de la page (toutes les 5 min)"
        >
          Lu à {whenParis(new Date(snapshot.fetchedAt))}, relecture à {clockParis(new Date(nextAt))}
        </span>
      )}
      {[0, 1, 2, 3].map((lvl, i) =>
        // Jaune, orange et rouge ne s'affichent que s'il y en a : au calme, la barre reste courte.
        lvl === 0 || counts[i]! > 0 ? (
          <span key={lvl} className="inline-flex items-center gap-1.5">
            <LevelBadge level={lvl as VigiLevel} compact />
            <span className="tabular-nums">
              {counts[i]} {VIGI_LABEL[lvl as VigiLevel].toLowerCase()}
            </span>
          </span>
        ) : null,
      )}
      {hors > 0 && (
        <span
          className="inline-flex items-center gap-1.5"
          title="Stations rattachées à aucun tronçon Vigicrues"
        >
          <span
            aria-hidden
            className="inline-block size-2.5 rounded-full border-2 border-navy bg-[#8a97a3]"
          />
          {hors} hors tronçon
        </span>
      )}
      {snapshot && shown > fresh && (
        <span
          className="inline-flex items-center gap-1.5"
          title="Dernière mesure de 2 à 24 h : valeur affichée, datée"
        >
          <span
            aria-hidden
            className="inline-block size-2.5 rounded-full border-2 border-dashed border-fg bg-[#8a97a3]"
          />
          {shown - fresh} mesure{shown - fresh > 1 ? "s" : ""} de plus de 2 h
          {fresh === 0 && lastObs > 0 && ` (Hub’Eau : dernière à ${clockParis(new Date(lastObs))})`}
        </span>
      )}
      {snapshot && shown < STATIONS.length && (
        <span
          className="inline-flex items-center gap-1.5"
          title="Pas de mesure depuis plus de 24 h"
        >
          <span
            aria-hidden
            className="inline-block size-2.5 rounded-full border-2 border-[#8a97a3] bg-white"
          />
          {STATIONS.length - shown} sans mesure
        </span>
      )}
      {vigilance && (
        <>
          <AlertCount label="APIC" card={vigilance.apic} />
          <AlertCount label="Flash" card={vigilance.flash} />
        </>
      )}
    </div>
  );
}

/** « à 14:05 » ou « le 2 déc. à 14:05 ». */
function atParis(d: Date) {
  const w = whenParis(d);
  return w.includes(" à ") ? `le ${w}` : `à ${w}`;
}

/**
 * Bandeau réservé aux problèmes : hauteurs qui n'ont pas pu être relues, ou
 * vigilance restée en arrière des hauteurs. Une lecture simplement âgée de
 * quelques minutes est déjà dite en bas d'écran (« Lu à …, relecture à … ») :
 * la redire ici prenait deux lignes sur téléphone (avis du 27/12/2026).
 */
function FreshnessNote() {
  const snapshot = useApp((s) => s.snapshot);
  const vigilance = useApp((s) => s.vigilance);
  const loading = useApp((s) => s.loading);
  const nextAt = useApp((s) => s.nextAt);
  const clock = useClock(); // rafraîchit l'âge affiché
  if (!snapshot || !clock) return null;
  const now = Date.now();
  const vigBehind =
    !!vigilance &&
    now - Date.parse(vigilance.lu) >= SNAPSHOT_OLD_MS + 3 * 60_000 &&
    Date.parse(snapshot.fetchedAt) - Date.parse(vigilance.lu) >= SNAPSHOT_OLD_MS;
  if (!snapshot.stale && !vigBehind) return null;
  const retry = loading
    ? "mise à jour en cours…"
    : `nouvelle tentative${nextAt ? ` à ${clockParis(new Date(nextAt))}` : " à la prochaine relecture"}.`;
  const parts = [
    snapshot.stale
      ? `Hauteurs lues pour la dernière fois ${atParis(new Date(snapshot.fetchedAt))} : le service qui les publie (Hub’Eau) ne répond pas`
      : "",
    vigBehind ? `Vigilance lue pour la dernière fois ${atParis(new Date(vigilance!.lu))}` : "",
  ].filter(Boolean);
  return (
    <div
      role="status"
      className="border-b border-accent/20 bg-[#eaf3fb] px-4 py-1.5 text-xs text-fg"
    >
      {parts.join(" · ")} — {retry}
    </div>
  );
}

export function AppShell() {
  const tab = useApp((s) => s.tab);
  const setTab = useApp((s) => s.setTab);
  const refresh = useApp((s) => s.refresh);
  const loading = useApp((s) => s.loading);
  const nextAt = useApp((s) => s.nextAt);
  const error = useApp((s) => s.error);
  const snapshot = useApp((s) => s.snapshot);
  const vigilance = useApp((s) => s.vigilance);
  const clock = useClock();
  const [retour, setRetour] = useState<string | null>(null);
  const retourTimer = useRef<number | undefined>(undefined);
  /**
   * Appui sur ↻ : un message dit ce qui s'est passé. Les hauteurs sont gardées
   * 1 à 3 min (serveur et CDN) : sans message, un appui qui ramène le même
   * relevé semblait ne rien faire (avis des visiteurs, 12/2026). Il donne
   * aussi l'heure de la prochaine relecture : inutile d'appuyer d'ici là.
   */
  const actualiser = async () => {
    const avant = useApp.getState().snapshot?.fetchedAt;
    await refresh();
    const s = useApp.getState();
    if (s.error || !s.snapshot) return; // le bandeau d'erreur le dit déjà
    const heure = clockParis(new Date(s.snapshot.fetchedAt));
    const suite = s.nextAt
      ? ` · prochaine relecture automatique à ${clockParis(new Date(s.nextAt))}`
      : "";
    setRetour(
      (s.snapshot.fetchedAt !== avant
        ? `Mis à jour : relevé de ${heure}`
        : `Déjà à jour : relevé de ${heure}`) + suite,
    );
    window.clearTimeout(retourTimer.current);
    retourTimer.current = window.setTimeout(() => setRetour(null), 6000);
  };
  const level = vigilance
    ? vigilance.maxLevel
    : snapshot
      ? maxLevel(Object.values(snapshot.vigi).map((v) => v.level))
      : -1;

  // Relecture à l'heure affichée (`nextAt`, 5 min après la précédente), seulement
  // quand l'onglet est visible ; sinon dès le retour sur l'onglet.
  useEffect(() => {
    hydrateJournal();
    hydrateLast();
    void refresh();
  }, [refresh]);
  useRelecture(nextAt, refresh);

  return (
    <div className="flex h-dvh flex-col bg-bg">
      <header className="shrink-0 bg-navy px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt=""
              width={28}
              height={28}
              className="size-7 shrink-0 rounded-md bg-white max-[359px]:hidden"
            />
            <div className="flex min-w-0 flex-col lg:flex-row lg:items-center lg:gap-2.5">
              <h1 className="whitespace-nowrap text-xl font-bold leading-tight tracking-tight">
                Crues 22
              </h1>
              <span
                className="shrink-0 text-[10px] font-semibold uppercase leading-none tracking-wider text-white/85 lg:rounded-full lg:border lg:border-white/40 lg:px-2 lg:py-0.5 lg:text-xs lg:leading-normal lg:tracking-wide lg:text-white"
                title="Démonstrateur développé sous licence libre avec des données libres d’accès : ce n’est pas un service officiel."
              >
                Démonstrateur
              </span>
            </div>
            <span className="hidden truncate text-sm text-white/70 lg:inline">
              Rivières et vigilance des Côtes-d’Armor
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <a
              href="/notice"
              aria-label="Notice d’utilisation du site"
              className="inline-flex h-11 items-center gap-1.5 rounded-[10px] px-2.5 text-sm font-medium text-white/90 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <BookOpen className="size-[18px]" aria-hidden />
              <span className="hidden sm:inline">Notice</span>
            </a>
            <AvisButton />
            <LevelPill level={level} />
            <span className="hidden w-[4.5rem] text-right text-sm tabular-nums text-white/75 md:inline">
              {clock ?? ""}
            </span>
            <button
              type="button"
              aria-label="Actualiser les données"
              title={
                nextAt
                  ? `Actualiser. Prochaine relecture automatique à ${clockParis(new Date(nextAt))}`
                  : undefined
              }
              onClick={() => void actualiser()}
              disabled={loading}
              className="grid size-11 place-items-center rounded-[10px] text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 disabled:opacity-60"
            >
              <RefreshCw className={twMerge("size-[18px]", loading && "animate-spin")} />
            </button>
          </div>
        </div>
        <BulletinLine />
      </header>

      <nav
        aria-label="Sections"
        className="fade-right scrollbar-none flex shrink-0 gap-1 overflow-x-auto border-b border-border bg-surface px-2 md:[mask-image:none]"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? "page" : undefined}
            className={twMerge(
              "relative h-11 shrink-0 px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60",
              tab === t.id
                ? "text-navy after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-t after:bg-accent"
                : "text-muted hover:text-fg",
            )}
          >
            {t.label}
          </button>
        ))}
        {/* Page statique à part (three.js), hors du routeur : lien plein. */}
        <a
          href="/relief/"
          className="flex h-11 shrink-0 items-center gap-1 px-3 text-sm font-medium text-muted hover:text-fg"
        >
          Simulation <ExternalLink className="size-3.5" />
        </a>
      </nav>

      {error && (
        <div
          role="alert"
          className="border-b border-vigi-3/30 bg-[#fdecec] px-4 py-2 text-sm text-fg"
        >
          Données incomplètes — {error}
          {snapshot ? ` · dernières hauteurs : ${clockParis(new Date(snapshot.fetchedAt))}` : ""}
        </div>
      )}
      <AlertsBanner />
      <FreshnessNote />

      <main className="relative min-h-0 flex-1">
        {tab === "carte" && (
          <div className="absolute inset-0">
            <MapView />
            <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col gap-2 p-3 md:max-w-xl">
              <MapOverlays />
            </div>
          </div>
        )}
        {tab === "stations" && (
          <div {...SCROLL_REGION} aria-label="Stations">
            <StationsView />
          </div>
        )}
        {tab === "journal" && (
          <div {...SCROLL_REGION} aria-label="Bulletin">
            <BulletinView />
          </div>
        )}
        {tab === "previsions48" && (
          <div {...SCROLL_REGION} aria-label="Prévision 48 h">
            <PrevisionJ0View />
          </div>
        )}
        {tab === "meteo" && (
          <div className="absolute inset-0" role="region" aria-label="Météo">
            <MeteoCarteView />
          </div>
        )}
        {tab === "sols" && (
          <div className="absolute inset-0" role="region" aria-label="Sols">
            <SolsCarteView />
          </div>
        )}
        {tab === "webcams" && (
          <div className="absolute inset-0">
            <WebcamsView />
          </div>
        )}
        {(tab === "carte" || tab === "stations") && <StationSheet />}
      </main>

      {retour && (
        <div
          role="status"
          className="pointer-events-none fixed inset-x-0 bottom-16 z-[900] flex justify-center px-4"
        >
          <span className="rounded-2xl bg-navy px-4 py-2 text-center text-sm font-medium text-white shadow-lg">
            {retour}
          </span>
        </div>
      )}
      <footer className="shrink-0 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]">
        <StatusBar />
      </footer>
    </div>
  );
}
