import { ExternalLink, MapPin, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { STATION_BY_CODE } from "@/lib/crues/catalog";
import { etaToPeak, firstRef, formatAge, isFresh, isShown, obsAgeMs, stationLevel } from "@/lib/crues/client";
import { VIGI_DETAIL } from "@/lib/crues/colors";
import { formatDischarge } from "@/lib/crues/figures";
import { fmtCmH, fmtGap, fmtM, fr, TREND_ARROW } from "@/lib/crues/format";
import { useApp } from "@/lib/crues/store";
import { stampParis } from "@/lib/crues/time";
import { courbeDisponible, encoreValable, previsionExperimentale } from "@/lib/crues/prevision-experimentale";
import { LevelBadge } from "./badge";
import { LineChart } from "./charts";
import { StationDeuxJours } from "./station-deux-jours";

// Crues de référence, de la plus basse à la plus haute (lisibles sur fond blanc).
const FLOOD_COLORS = ["#c99a00", "#ee7d1f", "#d62828"];

function shortFlood(label: string) {
  if (/xynthia/i.test(label)) return "Xynthia";
  if (/martin/i.test(label)) return "Martin";
  return label.match(/\d{4}/g)?.at(-1) ?? label.slice(0, 12);
}

type Flood = { label: string; height: number; color: string; short: string };

/** Hauteur actuelle sur une réglette graduée par les crues de référence. */
function FloodGauge({ height, floods }: { height: number | null; floods: Flood[] }) {
  const max = Math.max(...floods.map((f) => f.height), height ?? 0) * 1.08;
  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  return (
    <div className="relative h-7" aria-hidden>
      <div className="absolute inset-x-0 top-2.5 h-2 overflow-hidden rounded-full bg-[#e3e8ed]">
        {height != null && <div className="h-full rounded-full bg-accent" style={{ width: pct(height) }} />}
      </div>
      {floods.map((f) => (
        <div
          key={f.label}
          className="absolute top-0.5 h-6 w-0.5 rounded-full"
          style={{ left: pct(f.height), background: f.color }}
        />
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold text-fg">{title}</h3>
      {children}
    </section>
  );
}

export function StationSheet() {
  const selected = useApp((s) => s.selected);
  const setSelected = useApp((s) => s.setSelected);
  const snapshot = useApp((s) => s.snapshot);
  const vigilance = useApp((s) => s.vigilance);
  const tab = useApp((s) => s.tab);
  const showOnMap = useApp((s) => s.showOnMap);
  const forecasts = useApp((s) => s.forecasts);
  const modelForecasts = useApp((s) => s.modelForecasts);
  const station = selected ? STATION_BY_CODE[selected] : null;
  const panel = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const open = !!station;

  // Fiche ouverte (ou autre station) : le focus entre dans la fiche ; Échap la
  // ferme et rend le focus à l'élément qui l'avait ouverte (ligne du tableau).
  useEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && !panel.current?.contains(active) && active !== document.body) {
      opener.current = active;
    }
    panel.current?.focus({ preventScroll: true });
  }, [open, selected]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        setSelected(null);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      const back = opener.current;
      opener.current = null;
      if (back?.isConnected) back.focus({ preventScroll: true });
    };
  }, [open, setSelected]);

  if (!station || !selected) return null;

  const obs = snapshot?.observations[selected];
  const level = stationLevel(station, snapshot, vigilance);
  const fresh = isFresh(obs);
  const shown = isShown(obs);
  const age = obsAgeMs(obs?.date);
  // Mesure de moins de 24 h : hauteur, tendance, série et débit affichés. De 2
  // à 24 h, ils restent visibles mais l'heure de la mesure est mise en avant :
  // ils valent pour cette heure-là, pas pour maintenant.
  const hist = shown ? (snapshot?.history[selected] ?? []) : [];
  const speed = shown ? (obs?.trendCmH ?? null) : null;
  const trendLabel = shown ? (obs?.trendLabel ?? null) : null;
  const heightM = shown ? (obs?.heightM ?? null) : null;
  const floods: Flood[] = [...station.floods]
    .sort((a, b) => a.height - b.height)
    .slice(-3)
    // Couleur par rang depuis la plus haute : avec deux crues seulement (pas de s1), elles gardent les couleurs de s2 et s3.
    .map((f, i, arr) => ({ ...f, color: FLOOD_COLORS[i + 3 - arr.length] ?? "#d62828", short: shortFlood(f.label) }));
  const yMax = Math.max(0.8, ...floods.map((f) => f.height), heightM ?? 0, ...hist.map((h) => h.h)) * 1.08;
  const fc = forecasts?.stations[selected];
  // Prévision expérimentale Crues 22 : seulement quand Vigicrues ne publie rien.
  const mf = previsionExperimentale(station.code, forecasts, modelForecasts, Date.now());
  const premier = firstRef(station);
  const gap = heightM == null ? null : heightM - premier;
  const lowest = floods[0];
  const refs = floods.map((f) => ({ y: f.height, color: f.color }));

  return (
    // Dialogue non modal : la carte reste utilisable derrière (choisir une autre
    // station), d'où aria-modal="false" ; Échap ou « Fermer la fiche » le ferment.
    <aside
      ref={panel}
      role="dialog"
      aria-modal="false"
      aria-labelledby="station-sheet-title"
      tabIndex={-1}
      className="absolute inset-x-0 bottom-0 z-40 max-h-[72%] overflow-y-auto overscroll-contain rounded-t-2xl border border-border bg-surface shadow-[0_-8px_30px_rgb(16_33_50_/_0.22)] md:inset-y-3 md:right-3 md:left-auto md:w-[400px] md:max-h-none md:rounded-2xl md:shadow-[0_8px_30px_rgb(16_33_50_/_0.18)] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
    >
      <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border bg-surface px-4 pb-3 pt-2 md:pt-3">
        <div className="min-w-0">
          {/* Poignée : la fiche est un panneau du bas sur mobile. */}
          <div aria-hidden className="mx-auto mb-2 h-1 w-10 rounded-full bg-border md:hidden" />
          <h2 id="station-sheet-title" className="text-lg font-bold leading-tight text-fg">{station.name}</h2>
          <div className="mt-0.5 text-sm text-muted">
            {station.river}
          </div>
        </div>
        <Button variant="ghost" size="icon" aria-label="Fermer la fiche" onClick={() => setSelected(null)}>
          <X className="size-4" />
        </Button>
      </div>

      <div className="space-y-5 px-4 py-4">
        {station.troncon ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <LevelBadge level={level} />
            <span className="text-xs text-muted">
              {VIGI_DETAIL[level]}
              {snapshot?.vigi[selected]?.label ? ` · ${snapshot.vigi[selected]!.label}` : ""}
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex h-6 items-center rounded-full bg-surface-2 px-2.5 text-xs font-semibold text-navy ring-1 ring-navy/30">
              Sans vigilance
            </span>
            <span className="text-xs text-muted">
              Vigicrues ne suit pas cette rivière : pas de niveau de vigilance, mesures Hub’Eau seules.
            </span>
          </div>
        )}

        {snapshot && !fresh && (
          <div className="rounded-[12px] border border-vigi-2/40 bg-[#fff4e8] px-3 py-2 text-sm text-fg">
            {age == null || obs?.heightM == null
              ? "Aucune mesure Hub’Eau lue pour cette station : hauteur non disponible."
              : shown
                ? `Mesure de ${stampParis(new Date(obs.date!))}, il y a ${formatAge(age)} : Hub’Eau n’a rien publié depuis. Hauteur, tendance et débit ci-dessous valent pour cette heure-là.`
                : `Pas de mesure depuis ${formatAge(age)} : hauteur non disponible. Dernière valeur ${fmtM(obs.heightM)} le ${stampParis(new Date(obs.date!))}.`}
          </div>
        )}

        <div className="rounded-[14px] border border-border bg-surface-2 px-4 py-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-xs text-muted">Hauteur</div>
              <div className="text-4xl font-bold leading-none tabular-nums text-fg">
                {heightM == null ? "n.d." : fr(heightM)}
                {heightM != null && <span className="ml-1 text-lg font-medium text-muted">m</span>}
              </div>
            </div>
            <div className="text-right">
              <div
                className={
                  trendLabel === "hausse"
                    ? "text-base font-semibold tabular-nums text-warn"
                    : "text-base font-semibold tabular-nums text-fg"
                }
              >
                {trendLabel ? `${TREND_ARROW[trendLabel]} ${fmtCmH(speed)}` : "—"}
              </div>
              <div className="text-xs text-muted">
                {trendLabel ? `${trendLabel} sur 3 h` : "tendance non disponible"}
              </div>
            </div>
          </div>
          {lowest && (
            <>
              <div className="mt-3">
                <FloodGauge height={heightM} floods={floods} />
              </div>
              <p className="text-xs text-muted">
                {gap == null
                  ? `Plus basse crue connue : ${fmtM(premier)} (${lowest.short}).`
                  : gap >= 0
                    ? `${fmtGap(gap)} au-dessus de la plus basse crue connue (${lowest.short}, ${fmtM(premier)}).`
                    : `${fr(-gap)} m sous la plus basse crue connue (${lowest.short}, ${fmtM(premier)}).`}
              </p>
            </>
          )}
          <dl className="mt-3 grid grid-cols-2 gap-x-4 border-t border-border/70 pt-2 text-xs">
            <div>
              <dt className="text-muted">Débit</dt>
              <dd className="font-medium tabular-nums text-fg">{shown ? formatDischarge(obs?.discharge) : "n.d."}</dd>
            </div>
            <div>
              <dt className="text-muted">Relevé</dt>
              <dd className={fresh ? "font-medium text-fg" : "font-semibold text-warn"}>
                {shown && obs?.date
                  ? `${stampParis(new Date(obs.date))}${age != null ? ` · il y a ${formatAge(age)}` : ""}`
                  : "n.d."}
              </dd>
            </div>
          </dl>
        </div>

        <Section title="12 dernières heures et crues passées">
          {hist.length ? (
            <LineChart
              data={hist.map((p) => ({ t: p.t, y: p.h }))}
              refs={refs}
              yMax={yMax}
              format={(v) => fr(v, v < 10 ? 1 : 0)}
              label={`Hauteur à ${station.name} sur 12 heures`}
            />
          ) : (
            <div className="flex h-24 items-center justify-center rounded-[12px] border border-dashed border-border text-sm text-muted">
              {shown ? "Pas encore de série horaire" : "Série non disponible (pas de mesure depuis plus de 24 h)"}
            </div>
          )}
          <ul className="mt-3 divide-y divide-border/60">
            {floods
              .slice()
              .reverse()
              .map((f) => {
                const pct = heightM != null && f.height > 0 ? Math.round((heightM / f.height) * 100) : null;
                const eta = etaToPeak({ current: heightM, target: f.height, cmPerHour: speed, forecast: fc });
                return (
                  <li key={f.label} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="inline-block h-[3px] w-4 shrink-0 rounded-full" style={{ background: f.color }} />
                      <span className="truncate text-fg" title={f.label}>
                        {f.short}
                      </span>
                      <span className="shrink-0 text-xs text-muted">
                        {pct == null ? "" : `${pct} % · `}
                        {eta}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-fg">{fmtM(f.height)}</span>
                  </li>
                );
              })}
          </ul>
          <p className="mt-2 text-xs leading-snug text-muted">
            Hauteurs des crues passées (HydroPortail), pas des seuils de vigilance. Délai estimé au
            rythme des 3 dernières heures : ce n’est pas une prévision Vigicrues.
          </p>
        </Section>

        <StationDeuxJours key={selected} code={selected} />

        {fc && encoreValable(fc.points, Date.now()) && (
          <Section title="Prévision Vigicrues">
            <p className="mb-2 text-xs text-muted">
              Tendance centrale et maximum
              {fc.produced
                ? ` · produite le ${new Date(fc.produced).toLocaleString("fr-FR", {
                    timeZone: "Europe/Paris",
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}`
                : ""}
            </p>
            <LineChart
              data={fc.points.map((p) => ({
                t: new Date(p.t).toLocaleTimeString("fr-FR", {
                  timeZone: "Europe/Paris",
                  hour: "2-digit",
                  minute: "2-digit",
                }),
                y: p.moy,
                hi: p.max,
              }))}
              refs={refs}
              yMax={Math.max(yMax, ...fc.points.map((p) => p.max * 1.08))}
              color="#b35c00"
              height={160}
              tickEvery={4}
              format={(v) => fr(v, v < 10 ? 1 : 0)}
              label={`Prévision Vigicrues à ${station.name}`}
            />
          </Section>
        )}
        {mf && (
          <Section title="Prévision calculée par le site (pas Vigicrues)">
            <p className="mb-2 rounded-[8px] border border-[#7c3aed] px-2 py-1.5 text-xs leading-snug text-fg">
              <strong>Ce n’est pas une prévision Vigicrues.</strong>{" "}
              {station.predicted
                ? "Vigicrues n’a rien en cours pour cette station ; sa prévision remplacera ce calcul dès qu’elle paraîtra"
                : "Vigicrues ne prévoit pas cette station"}
              {" "}: courbe calculée par le site Crues 22 (apprentissage automatique), en essai.
              La hauteur peut monter plus haut que la bande, surtout quand l’eau monte vite.{" "}
              <a
                className="underline"
                href="/notice#prevision-heure-par-heure-des-stations-sans-vigicrues-experimentale"
              >
                Comment elle est faite
              </a>
            </p>
            {courbeDisponible(mf) ? (
              <>
                <p className="mb-2 text-xs text-muted">
                  Hauteur la plus probable et fourchette (8 chances sur 10 d’y être en temps ordinaire)
                  {mf.emission
                    ? ` · depuis la mesure de ${new Date(mf.emission).toLocaleString("fr-FR", {
                        timeZone: "Europe/Paris",
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}`
                    : ""}
                  {mf.plusHaute
                    ? ` · jusqu’à ${fmtM(mf.plusHaute.centrale.m)} (haute ${fmtM(mf.plusHaute.haute.m)})`
                    : ""}
                </p>
                <LineChart
                  data={mf.points.map((p) => ({
                    t: new Date(p.t).toLocaleTimeString("fr-FR", {
                      timeZone: "Europe/Paris",
                      hour: "2-digit",
                      minute: "2-digit",
                    }),
                    y: p.moy,
                    hi: p.max,
                    lo: p.min,
                  }))}
                  refs={refs}
                  yMax={Math.max(yMax, ...mf.points.map((p) => p.max * 1.08))}
                  color="#7c3aed"
                  bandFill="rgb(124 58 237 / 0.14)"
                  height={160}
                  tickEvery={12}
                  format={(v) => fr(v, v < 10 ? 1 : 0)}
                  label={`Prévision expérimentale Crues 22 à ${station.name}, pas une prévision Vigicrues`}
                />
              </>
            ) : (
              <p className="text-xs text-muted">
                {mf.motif ?? "Pas de prévision expérimentale pour l’instant."}
              </p>
            )}
          </Section>
        )}
        {(station.predicted || fc) &&
          !encoreValable(fc?.points, Date.now()) &&
          // Le calcul du site remplace « aucune prévision », jamais « non lue ».
          (!courbeDisponible(mf) || !forecasts?.lu || forecasts.nonLues?.includes(selected)) && (
          <p className="text-xs text-muted">
            {forecasts == null
              ? "Lecture de la prévision Vigicrues…"
              : !forecasts.lu || forecasts.nonLues?.includes(selected)
                ? "Prévision Vigicrues non lue pour l’instant."
                : "Aucune prévision à jour : Vigicrues n’en a pas en cours pour cette station."}
          </p>
        )}

        <a
          className="flex h-11 items-center justify-center rounded-full bg-navy text-sm font-medium text-white hover:bg-navy-2"
          href={`/relief/?station=${selected}`}
        >
          Simuler une inondation ici ›
        </a>
        <div className="flex flex-wrap gap-2 pb-2">
          {tab !== "carte" && (
            <Button variant="outline" size="sm" onClick={showOnMap}>
              <MapPin className="size-3.5" /> Voir sur la carte
            </Button>
          )}
          <a
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-medium text-accent hover:bg-surface-2"
            href={`https://www.vigicrues.gouv.fr/station/${selected}`}
            target="_blank"
            rel="noreferrer"
          >
            Vigicrues <ExternalLink className="size-3.5 text-muted" />
          </a>
          <a
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-border px-4 text-sm font-medium text-accent hover:bg-surface-2"
            href={`https://hydro.eaufrance.fr/stationhydro/${selected}/synthese`}
            target="_blank"
            rel="noreferrer"
          >
            HydroPortail <ExternalLink className="size-3.5 text-muted" />
          </a>
        </div>
        <p className="pb-2 text-xs text-muted">Code de la station : {station.code}</p>
      </div>
    </aside>
  );
}
