import {
  Check,
  ChevronDown,
  ChevronRight,
  CloudRain,
  Droplets,
  Gauge,
  Layers,
  Radar,
  Video,
  Waves,
  Wind,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { twMerge } from "tailwind-merge";
import { Button } from "@/components/ui/button";
import { HARBORS, WEBCAMS } from "@/lib/crues/catalog";
import { dailyRain, harborMeteo, nextShom, rainDays } from "@/lib/crues/client";
import { rainHex, readableOn, vigiHex, VIGI_LABEL } from "@/lib/crues/colors";
import { fr } from "@/lib/crues/format";
import { coeffNear } from "@/lib/crues/tide-coeff";
import { mot as motSol } from "@/lib/crues/sols-carte";
import { useApp } from "@/lib/crues/store";
import { hhmm, parisHourIso, weekdayShort } from "@/lib/crues/time";
import type { MapOverlay } from "@/lib/crues/types";

const OVERLAYS: { id: MapOverlay; label: string; icon: typeof Droplets }[] = [
  { id: "sols", label: "Humidité des sols", icon: Droplets },
  { id: "pluie", label: "Pluie", icon: CloudRain },
  { id: "surcote", label: "Surcote de la mer", icon: Wind },
  { id: "previsions", label: "Prévisions des rivières", icon: Gauge },
];

function TideBox({ label, time, sub }: { label: string; time: string; sub?: ReactNode }) {
  return (
    <div className="rounded-[10px] bg-surface-2 px-3 py-2">
      <div className="text-xs text-muted">{label}</div>
      <div className="text-base font-semibold tabular-nums text-fg">{time}</div>
      {sub && <div className="text-xs tabular-nums text-muted">{sub}</div>}
    </div>
  );
}

/** Hauteur au-dessus du zéro des cartes ; précision dite sous le tableau. */
const cote = (h: number | null | undefined) => (h == null ? null : `≈ ${fr(h)} m`);

/** Vives-eaux à partir de 95 (grande marée) ; mortes-eaux sous 45. */
function coeffWord(c: number) {
  if (c >= 95) return "grande marée";
  if (c >= 70) return "vives-eaux";
  if (c <= 45) return "mortes-eaux";
  return "";
}

function CoeffValue({ c }: { c: number | null }) {
  if (c == null) return <span className="text-muted">n.d.</span>;
  return (
    <span
      className={c >= 95 ? "font-semibold text-alert" : c >= 70 ? "font-semibold text-warn" : ""}
    >
      {c}
    </span>
  );
}

function TidePanel() {
  const tides = useApp((s) => s.tides);
  if (!tides) return null;
  const events = (tides.events ?? []).filter((e) => Date.parse(e.t) > Date.now()).slice(0, 8);
  const byDay = new Map<string, typeof events>();
  for (const e of events) {
    const d = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date(e.t));
    byDay.set(d, [...(byDay.get(d) ?? []), e]);
  }
  const today = tides.days[0];
  const nextCoeff = tides.nextHigh ? coeffNear(tides.highs, tides.nextHigh.t) : null;
  // Pas de colonne de « n.d. » quand aucun coefficient n'a été lu.
  const hasCoeff = (tides.highs?.length ?? 0) > 0;
  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-fg">Marées · {tides.harbor}</h2>
        <span className="text-xs text-muted">{tides.source || "non lu"}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-[10px] bg-surface-2 px-3 py-2">
          <div className="text-xs text-muted">Coeff. du jour</div>
          <div className="text-base font-semibold tabular-nums text-fg">
            {today?.max == null ? (
              <span className="text-sm font-normal text-muted">non disponible</span>
            ) : (
              <CoeffValue c={today.max} />
            )}
          </div>
          {today?.max != null && coeffWord(today.max) && (
            <div className="text-xs text-muted">{coeffWord(today.max)}</div>
          )}
        </div>
        <TideBox
          label="Pleine mer"
          time={tides.nextHigh ? hhmm(tides.nextHigh.t) : "n.d."}
          sub={
            tides.nextHigh && (
              <>
                <span className="block">{cote(tides.nextHigh.h)}</span>
                {nextCoeff != null && <span className="block">coeff {nextCoeff}</span>}
              </>
            )
          }
        />
        <TideBox
          label="Basse mer"
          time={tides.nextLow ? hhmm(tides.nextLow.t) : "n.d."}
          sub={tides.nextLow && cote(tides.nextLow.h)}
        />
      </div>
      {byDay.size > 0 ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="py-1 font-medium">Jour</th>
              <th className="py-1 font-medium">Pleines (PM) et basses mers (BM)</th>
              {hasCoeff && <th className="py-1 text-right font-medium">Coeff.</th>}
            </tr>
          </thead>
          <tbody>
            {[...byDay.entries()].map(([d, list]) => {
              const coeffs = list
                .filter((e) => e.kind === "PM")
                .map((e) => ({ t: e.t, c: coeffNear(tides.highs, e.t) }));
              return (
                <tr key={d} className="border-t border-border/70 align-top">
                  <td className="w-20 py-1 pr-2 capitalize text-muted">{weekdayShort(d)}</td>
                  <td className="py-1 tabular-nums text-fg">
                    {list.map((e) => (
                      <span key={e.t} className="mr-3 inline-block whitespace-nowrap">
                        <span className={e.kind === "PM" ? "font-semibold" : "text-muted"}>
                          {e.kind}
                        </span>{" "}
                        {hhmm(e.t)}
                      </span>
                    ))}
                  </td>
                  {hasCoeff && (
                    <td className="whitespace-nowrap py-1 text-right tabular-nums">
                      {coeffs.length === 0 ? (
                        <span className="text-muted">—</span>
                      ) : (
                        coeffs.map((x, i) => (
                          <span key={x.t}>
                            {i > 0 && " / "}
                            <CoeffValue c={x.c} />
                          </span>
                        ))
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="text-sm text-muted">Heures de marée non disponibles pour le moment.</p>
      )}
      <p className="text-xs leading-snug text-muted">
        {tides.coeffSource
          ? `Coefficients : ${tides.coeffSource}, un par pleine mer.`
          : "Coefficients non disponibles."}
        {tides.note ? ` ${tides.note}` : ""}
      </p>
    </div>
  );
}

/** Une ligne du menu « Couches » : cochée quand la couche est affichée. */
function Ligne({
  active,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: typeof Droplets;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className="flex min-h-11 w-full items-center gap-2.5 border-b border-border/60 px-3 py-2 text-left text-sm text-fg hover:bg-surface-2"
    >
      <span
        aria-hidden
        className={twMerge(
          "grid size-4 shrink-0 place-items-center rounded border",
          active ? "border-navy bg-navy text-white" : "border-muted",
        )}
      >
        {active && <Check className="size-3" />}
      </span>
      <Icon className="size-4 shrink-0 text-muted" aria-hidden />
      <span>{label}</span>
    </button>
  );
}

/** Ce que disent les pastilles de la carte (l'ancienne barre du bas). */
export function LegendePastilles() {
  const rond = "inline-block size-2.5 shrink-0 rounded-full";
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
      {([0, 1, 2, 3] as const).map((l) => (
        <li key={l} className="flex items-center gap-1.5">
          <span aria-hidden className={rond} style={{ background: vigiHex(l) }} />
          vigilance {VIGI_LABEL[l].toLowerCase()}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span aria-hidden className={`${rond} border-2 border-navy bg-[#8a97a3]`} /> sans vigilance
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className={`${rond} border-2 border-dashed border-fg bg-[#8a97a3]`} />{" "}
        mesure de plus de 2 h
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden className={`${rond} border-2 border-[#8a97a3] bg-white`} /> sans mesure
      </li>
    </ul>
  );
}

export function MapOverlays() {
  const radar = useApp((s) => s.radar);
  const setRadar = useApp((s) => s.setRadar);
  const overlay = useApp((s) => s.mapOverlay);
  const setOverlay = useApp((s) => s.setMapOverlay);
  const rainDay = useApp((s) => s.rainDay);
  const setRainDay = useApp((s) => s.setRainDay);
  const meteo = useApp((s) => s.meteo);
  const sols = useApp((s) => s.sols);
  const forecasts = useApp((s) => s.forecasts);
  const tides = useApp((s) => s.tides);
  const showTides = useApp((s) => s.showTides);
  const surcote = useApp((s) => s.surcote);
  const showPpr = useApp((s) => s.showPpr);
  const setShowPpr = useApp((s) => s.setShowPpr);
  const setShowTides = useApp((s) => s.setShowTides);
  const setWebcams = useApp((s) => s.setWebcams);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMenu(false);
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [menu]);
  const days = rainDays(meteo);
  const active = rainDay && days.some((d) => d.date === rainDay) ? rainDay : days[0]?.date;
  // Secteur au sol le plus humide.
  const indices = (sols ?? []).map((s) => s.v).filter((n): n is number => n != null);
  const sol = indices.length ? Math.max(...indices) : null;
  const rain = active && meteo?.length ? Math.max(...meteo.map((m) => dailyRain(m, active))) : null;
  // Surcote du Shom à la prochaine pleine mer quand elle est lue, sinon pression seule.
  const utcNow = new Date().toISOString();
  const shomSurges = surcote?.lu
    ? HARBORS.map((h) => nextShom(surcote, h.id, utcNow)?.shomCm).filter((n): n is number => n != null)
    : [];
  const surges = shomSurges.length
    ? shomSurges
    : harborMeteo(meteo, parisHourIso())
        .map((h) => h.surgeCm)
        .filter((n): n is number => n != null);
  const surgeLabel = (() => {
    if (!surges.length) return null;
    const fmt = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}`;
    const lo = Math.min(...surges);
    const hi = Math.max(...surges);
    return lo === hi ? `${fmt(lo)} cm` : `${fmt(lo)} à ${fmt(hi)} cm`;
  })();
  const pub = forecasts?.published ?? null;

  const coeff = tides?.days[0]?.max ?? null;
  const maree =
    coeff != null
      ? `Marées · coefficient ${coeff}`
      : tides?.nextHigh
        ? `Marées · pleine mer ${hhmm(tides.nextHigh.t)}`
        : "Marées";
  const labelFor = (id: MapOverlay, fallback: string) => {
    if (id === "sols" && sol != null) return `Humidité des sols · ${motSol(sol)}`;
    if (id === "pluie" && rain != null) return `Pluie · ${Math.round(rain)} mm`;
    if (id === "surcote" && surgeLabel) return `Surcote de la mer${shomSurges.length ? " (Shom)" : ""} · ${surgeLabel}`;
    if (id === "previsions" && forecasts?.lu === false) return "Prévisions des rivières · non lues";
    if (id === "previsions" && pub != null) return pub > 0 ? `Prévisions des rivières · ${pub}` : fallback;
    return fallback;
  };

  const nombre = [radar, showTides, showPpr, overlay !== "none"].filter(Boolean).length;
  const choisir = (action: () => void) => {
    action();
    setMenu(false);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={menu ? "chip-on" : "chip"}
          size="sm"
          className="pointer-events-auto"
          aria-expanded={menu}
          onClick={() => setMenu((o) => !o)}
        >
          <Layers className="size-3.5" /> Couches
          {nombre > 0 && ` · ${nombre}`}
          <ChevronDown className={twMerge("size-3.5", menu && "rotate-180")} />
        </Button>
        <a
          href="/relief/"
          className="pointer-events-auto inline-flex h-11 items-center rounded-full border border-border bg-surface px-3.5 text-sm font-medium text-fg shadow-[0_1px_4px_rgb(16_33_50_/_0.16)] hover:bg-surface-2"
        >
          Simuler une inondation ›
        </a>
      </div>
      {menu && (
        <div className="pointer-events-auto max-h-[55dvh] w-full max-w-xs overflow-y-auto rounded-[12px] border border-border bg-surface shadow-[0_8px_24px_rgb(16_33_50_/_0.22)]">
          <Ligne active={radar} icon={Radar} label="Radar de pluie" onClick={() => choisir(() => setRadar(!radar))} />
          <Ligne active={showTides} icon={Waves} label={maree} onClick={() => choisir(() => setShowTides(!showTides))} />
          <Ligne active={showPpr} icon={Layers} label="Zones inondables" onClick={() => choisir(() => setShowPpr(!showPpr))} />
          {OVERLAYS.map((o) => (
            <Ligne
              key={o.id}
              active={overlay === o.id}
              icon={o.icon}
              label={labelFor(o.id, o.label)}
              onClick={() => choisir(() => setOverlay(o.id))}
            />
          ))}
          <button
            type="button"
            onClick={() => choisir(() => setWebcams(true))}
            className="flex min-h-11 w-full items-center gap-2.5 border-b border-border/60 px-3 py-2 text-left text-sm text-fg hover:bg-surface-2"
          >
            <span aria-hidden className="size-4 shrink-0" />
            <Video className="size-4 shrink-0 text-muted" aria-hidden />
            <span className="flex-1">Webcams ({WEBCAMS.length})</span>
            <ChevronRight className="size-4 text-muted" aria-hidden />
          </button>
          <div className="px-3 py-2.5">
            <LegendePastilles />
          </div>
        </div>
      )}
      {showTides && (
        <div className="pointer-events-auto max-h-[45dvh] overflow-y-auto rounded-[12px] border border-border bg-surface p-3 shadow-[0_8px_24px_rgb(16_33_50_/_0.18)] md:max-w-md">
          {tides ? <TidePanel /> : <p className="text-xs text-muted">Chargement des marées…</p>}
        </div>
      )}
      {overlay === "pluie" && days.length > 0 && (
        <div className="pointer-events-auto flex flex-wrap gap-1.5 p-0.5">
          {days.map((d) => {
            // Couleur du cumul le plus fort des zones ce jour-là (même échelle que les pastilles).
            const mm = meteo?.length ? Math.max(...meteo.map((m) => dailyRain(m, d.date))) : null;
            const tone = mm == null ? null : readableOn(rainHex(mm));
            const on = active === d.date;
            const long = new Date(`${d.date}T12:00:00`).toLocaleDateString("fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
            });
            const tip = mm == null ? long : `${long} : jusqu’à ${fr(mm, 1)} mm`;
            return (
              <button
                key={d.date}
                type="button"
                aria-pressed={on}
                aria-label={tip}
                title={tip}
                onClick={() => setRainDay(d.date)}
                style={tone ? { background: tone.bg, color: tone.fg } : undefined}
                className={twMerge(
                  "h-11 rounded-full border border-black/10 bg-surface px-3.5 text-sm text-fg shadow-[0_1px_4px_rgb(16_33_50_/_0.12)] hover:brightness-95",
                  // Jour choisi : contour marine détaché et libellé souligné, la couleur restant celle de la pluie.
                  on &&
                    "font-semibold underline decoration-2 underline-offset-4 ring-2 ring-navy ring-offset-2 ring-offset-surface",
                )}
              >
                {d.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
