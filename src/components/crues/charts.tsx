/**
 * Graphiques SVG du site : courbe de hauteur avec repères de crue, barres de
 * pluie. Écrits à la main pour ne pas charger une bibliothèque de graphiques
 * (≈ 300 kB) dès l'accueil.
 */
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

const AXIS = "#5a6875";
const GRID = "#e3e8ed";

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setWidth(Math.round(w));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Pas « rond » (1, 2, 5 × 10ⁿ) pour 3 à 5 graduations. */
function niceTicks(max: number, count = 4) {
  if (!(max > 0)) return [0];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = 0; v <= max + 1e-9; v += step) out.push(+v.toFixed(6));
  return out;
}

function Readout({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute right-1 top-0 rounded-[6px] border border-border bg-surface px-2 py-0.5 text-xs font-medium tabular-nums text-fg shadow-sm">
      {children}
    </div>
  );
}

function nearestIndex(e: PointerEvent<SVGSVGElement>, left: number, plotW: number, n: number) {
  const box = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - box.left - left;
  return Math.max(0, Math.min(n - 1, Math.round((x / plotW) * (n - 1))));
}

export type ChartRef = { y: number; color: string };

/**
 * Courbe (aire) sur une série régulière. `hi` trace une enveloppe (prévision
 * maximale) sous la courbe ; `refs` des repères horizontaux en pointillés.
 */
export function LineChart({
  data,
  refs = [],
  yMax,
  color = "#17324d",
  fill = "rgb(31 106 165 / 0.14)",
  bandFill = "rgb(238 125 31 / 0.16)",
  height = 192,
  tickEvery = 2,
  format,
  label,
}: {
  /**
   * hi seul : aire sous le haut de la fourchette ; hi et lo : bande entre les deux.
   * `tick` : étiquette d'axe imposée (aux seuls points qui en ont une), `t` restant
   * le texte de la lecture au doigt.
   */
  data: Array<{ t: string; y: number; hi?: number; lo?: number; tick?: string }>;
  refs?: ChartRef[];
  yMax: number;
  color?: string;
  fill?: string;
  bandFill?: string;
  height?: number;
  tickEvery?: number;
  format: (v: number) => string;
  label: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const m = { top: 8, right: 8, bottom: 18, left: 34 };
  const plotW = Math.max(10, width - m.left - m.right);
  const plotH = height - m.top - m.bottom;
  const n = data.length;
  const x = (i: number) => m.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => m.top + plotH - (Math.min(v, yMax) / yMax) * plotH;
  const path = (get: (d: (typeof data)[number]) => number) =>
    data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(get(d)).toFixed(1)}`).join("");
  const area = (get: (d: (typeof data)[number]) => number) =>
    `${path(get)}L${x(n - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z`;
  const hasBand = data.some((d) => d.hi != null);
  const hasLo = data.some((d) => d.lo != null);
  const band = () =>
    `${path((d) => d.hi ?? d.y)}${data
      .map((d, i) => [i, d.lo ?? d.y] as const)
      .reverse()
      .map(([i, v]) => `L${x(i).toFixed(1)},${y(v).toFixed(1)}`)
      .join("")}Z`;
  const h = hover != null ? data[hover] : null;

  return (
    <div ref={ref} className="relative" style={{ height }}>
      {width > 0 && n > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={label}
          className="touch-pan-y"
          onPointerMove={(e) => setHover(nearestIndex(e, m.left, plotW, n))}
          onPointerDown={(e) => setHover(nearestIndex(e, m.left, plotW, n))}
          onPointerLeave={() => setHover(null)}
        >
          {niceTicks(yMax).map((v) => (
            <g key={v}>
              <line x1={m.left} x2={width - m.right} y1={y(v)} y2={y(v)} stroke={GRID} />
              <text x={m.left - 6} y={y(v) + 3} textAnchor="end" fontSize={11} fill={AXIS}>
                {format(v)}
              </text>
            </g>
          ))}
          {data.some((d) => d.tick != null) &&
            data.map((d, i) =>
              d.tick != null ? (
                <g key={`k${i}`}>
                  {i > 0 && <line x1={x(i)} x2={x(i)} y1={m.top} y2={m.top + plotH} stroke={GRID} />}
                  <text x={x(i) + 3} y={height - 4} textAnchor="start" fontSize={11} fill={AXIS}>
                    {d.tick}
                  </text>
                </g>
              ) : null,
            )}
          {!data.some((d) => d.tick != null) && data.map((d, i) => {
            // Une étiquette tous les `step` points, au moins 48 px entre deux ;
            // la dernière seulement si elle ne touche pas la précédente.
            const step = Math.max(tickEvery, Math.ceil(48 / (plotW / Math.max(1, n - 1))));
            const isLast = i === n - 1;
            const show = i % step === 0 || (isLast && ((n - 1) % step) * (plotW / Math.max(1, n - 1)) >= 48);
            return show ? (
              <text
                key={i}
                x={x(i)}
                y={height - 4}
                textAnchor={i === 0 ? "start" : isLast ? "end" : "middle"}
                fontSize={11}
                fill={AXIS}
              >
                {d.t}
              </text>
            ) : null;
          })}
          {hasBand && <path d={hasLo ? band() : area((d) => d.hi ?? d.y)} fill={bandFill} />}
          <path d={area((d) => d.y)} fill={hasBand ? "none" : fill} />
          <path d={path((d) => d.y)} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
          {refs.map((r) => (
            <line
              key={`${r.y}-${r.color}`}
              x1={m.left}
              x2={width - m.right}
              y1={y(r.y)}
              y2={y(r.y)}
              stroke={r.color}
              strokeWidth={1.5}
              strokeDasharray="5 4"
            />
          ))}
          {h && hover != null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={m.top} y2={m.top + plotH} stroke={AXIS} strokeDasharray="2 3" />
              <circle cx={x(hover)} cy={y(h.y)} r={4} fill={color} stroke="#ffffff" strokeWidth={2} />
            </g>
          )}
        </svg>
      )}
      {h && (
        <Readout>
          {h.t} · {format(h.y)}
          {h.hi != null && h.lo != null
            ? ` (fourchette ${format(h.lo)} – ${format(h.hi)})`
            : h.hi != null
              ? ` (max ${format(h.hi)})`
              : ""}
        </Readout>
      )}
    </div>
  );
}

export function BarChart({
  data,
  color = "#2f6fd0",
  height = 112,
  tickEvery = 3,
  format,
  label,
}: {
  /** `tick` : étiquette d'axe imposée, avec un trait de séparation ; `color` : couleur de la barre. */
  data: Array<{ t: string; y: number; tick?: string; color?: string }>;
  color?: string;
  height?: number;
  tickEvery?: number;
  format: (v: number) => string;
  label: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const m = { top: 6, right: 2, bottom: 16, left: 2 };
  const plotW = Math.max(10, width - m.left - m.right);
  const plotH = height - m.top - m.bottom;
  const n = data.length;
  // Échelle : au moins 2 mm, pour qu'une bruine ne remplisse pas le graphique.
  const max = Math.max(2, ...data.map((d) => d.y));
  const slot = plotW / Math.max(1, n);
  // Au moins 44 px entre deux étiquettes d'heure.
  const step = Math.max(tickEvery, Math.ceil(44 / slot));
  const h = hover != null ? data[hover] : null;
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setHover(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - box.left - m.left) / slot))));
  };

  return (
    <div ref={ref} className="relative" style={{ height }}>
      {width > 0 && n > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={label}
          className="touch-pan-y"
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setHover(null)}
        >
          <line x1={m.left} x2={width - m.right} y1={m.top + plotH} y2={m.top + plotH} stroke={GRID} />
          {data.map((d, i) => {
            const bh = (d.y / max) * plotH;
            const ticks = data.some((x) => x.tick != null);
            return (
              <g key={i}>
                {ticks && d.tick != null && i > 0 && (
                  <line x1={m.left + i * slot} x2={m.left + i * slot} y1={m.top} y2={m.top + plotH} stroke={GRID} />
                )}
                <rect
                  x={m.left + i * slot + slot * 0.15}
                  y={m.top + plotH - bh}
                  width={slot * 0.7}
                  height={bh}
                  rx={Math.min(2, slot * 0.3)}
                  fill={d.color ?? color}
                  opacity={hover == null || hover === i ? 1 : 0.55}
                />
                {ticks && d.tick != null && (
                  <text x={m.left + i * slot + 3} y={height - 3} textAnchor="start" fontSize={11} fill={AXIS}>
                    {d.tick}
                  </text>
                )}
                {!ticks && i % step === 0 && (
                  <text
                    x={i === 0 ? m.left : m.left + i * slot + slot / 2}
                    y={height - 3}
                    textAnchor={i === 0 ? "start" : "middle"}
                    fontSize={11}
                    fill={AXIS}
                  >
                    {d.t}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {h && (
        <Readout>
          {h.t} · {format(h.y)}
        </Readout>
      )}
    </div>
  );
}
