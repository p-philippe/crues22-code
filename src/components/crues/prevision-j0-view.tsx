/**
 * Onglet « Prévision 48 h » : risque expérimental de rivière très haute DEMAIN et
 * APRÈS-DEMAIN, émis AUJOURD'HUI par le connecteur Crues 22 (`get_prevision`,
 * apprentissage automatique), et indicateur des embouchures.
 *
 * L'écran principal ne montre que les indicateurs, en mots simples pour le
 * public ; toutes les explications (méthode, dates, évaluation, limites)
 * sont dans la notice, ouverte par le bouton « Notice ». Site grand public :
 * pas de jargon (ni « Q99 », ni « courbe de tarage ») dans les textes affichés ;
 * les avertissements sont reformulés ici en mots simples. Règles reprises du
 * connecteur : statut expérimental, un risque faible n'est pas une absence de
 * risque, la vigilance et les prévisions Vigicrues priment. Le violet n'est pas
 * une couleur de vigilance. La hauteur attendue (débit converti par la courbe
 * de tarage, jamais extrapolée) est située par rapport aux seuils s1/s2/s3 ;
 * la prévision officielle Vigicrues vient de la même lecture (`get_prevision`).
 */
import {
  ArrowDown,
  BookOpen,
  ArrowRight,
  ChevronDown,
  ExternalLink,
  FlaskConical,
  Landmark,
  RefreshCw,
  TriangleAlert,
  Waves,
  X,
} from "lucide-react";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import { STATION_BY_CODE } from "@/lib/crues/catalog";
import { isShown } from "@/lib/crues/client";
import { fmtM, fr } from "@/lib/crues/format";
import { partRepere } from "@/lib/crues/repere";
import { useApp } from "@/lib/crues/store";
import { prochainePrevision, relecturePrevision } from "@/lib/crues/horaires";
import { clockParis, stampParis } from "@/lib/crues/time";
import type {
  Echeance,
  Estuaire,
  EstuaireJour,
  Hauteur,
  PrevisionJ0Pack,
  StationJ0,
  VigiPrevision,
} from "@/lib/server/prevision-j0.server";
import { LevelBadge } from "./badge";
import { BASEMAP } from "./map-view";
import { useRelecture } from "./use-relecture";

type Jour = "demain" | "apresDemain";
const VIGI_COLOR = "#1f4e8c";

/* ---------- Dates ---------- */

const dayFmt = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${iso}T12:00:00Z`));

const longDay = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${iso}T12:00:00Z`));

const mm = (v: number | null | undefined) =>
  v == null ? "—" : v < 0.05 ? "0" : fr(v, v < 10 ? 1 : 0);
const pct = (p: number) => (p < 0.01 ? "< 1 %" : `${Math.round(p * 100)} %`);
const m3 = (v: number) => `${fr(v, v < 10 ? 2 : 1)} m³/s`;

/* ---------- Niveaux de risque (mots simples à l'écran, chiffres dans la notice) ---------- */

type Classe = {
  key: string;
  label: string;
  phrase: string;
  range: string;
  fill: string;
  text: string;
  min: number;
};

const CLASSES: Classe[] = [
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

const classeOf = (p: number | null | undefined) =>
  p == null ? null : [...CLASSES].reverse().find((c) => p >= c.min)!;

function ProbaChip({ e, big }: { e: Echeance | null; big?: boolean }) {
  const c = classeOf(e?.probabilite);
  if (!e || !c) {
    return (
      <span className="inline-flex h-7 min-w-20 items-center justify-center rounded-md border border-dashed border-border px-2 text-xs text-muted">
        indisponible
      </span>
    );
  }
  return (
    <span
      title={`Risque de rivière très haute le ${longDay(e.jour)} : ${pct(e.probabilite)}`}
      className={twMerge(
        "inline-flex items-center justify-center whitespace-nowrap rounded-md px-2 font-semibold",
        big ? "h-8 min-w-24 text-base" : "h-7 min-w-20 text-xs",
      )}
      style={{ background: c.fill, color: c.text }}
    >
      {c.label}
    </span>
  );
}

function Legende({ className }: { className?: string }) {
  return (
    <ul className={twMerge("flex flex-wrap items-center gap-x-3 gap-y-1 text-xs", className)}>
      <li className="text-muted">Risque de rivière très haute :</li>
      {CLASSES.map((c) => (
        <li key={c.key} className="flex items-center gap-1.5">
          <span
            className="inline-block size-3.5 rounded-full border border-navy"
            style={{ background: c.fill }}
          />
          <span className="text-fg">{c.label}</span>
        </li>
      ))}
    </ul>
  );
}

const echeanceOf = (s: StationJ0, j: Jour) => (j === "demain" ? s.demain : s.apresDemain);
const probaOf = (s: StationJ0, j: Jour) => echeanceOf(s, j)?.probabilite ?? null;

/* ---------- Hauteur attendue (débit converti par la courbe de tarage) ---------- */

/** « 0,68 m », « plus de 1,85 m », « moins de 0,10 m », ou null. */
function hauteurMot(h: Hauteur | null | undefined) {
  if (!h) return null;
  if (h.m != null) return fmtM(h.m);
  if (h.auMoins != null) return `plus de ${fmtM(h.auMoins)}`;
  if (h.moinsDe != null) return `moins de ${fmtM(h.moinsDe)}`;
  return null;
}

/** Le seuil est atteint (s1, s2, s3 ou « au moins » l'un d'eux). */
const seuilAtteint = (h: Hauteur | null | undefined) =>
  !!h?.seuil && !h.seuil.startsWith("sous_") && h.seuil !== "indetermine";

/** Position de la hauteur haute par rapport aux seuils, en mots. */
function seuilMot(h: Hauteur | null | undefined, code: string) {
  const st = STATION_BY_CODE[code];
  const val = (k: string) => {
    const v = st?.[k as "s1" | "s2" | "s3"];
    return v != null ? ` (${fmtM(v)})` : "";
  };
  const k = h?.seuil;
  if (!k) return null;
  if (k === "indetermine") return "impossible à situer par rapport aux plus fortes crues connues";
  if (k.startsWith("sous_")) return `sous ${k.slice(5)}${val(k.slice(5))}`;
  if (k.startsWith("au_moins_")) return `${k.slice(9)}${val(k.slice(9))} dépassé`;
  return `${k}${val(k)} atteint`;
}

function HauteurMini({ e, code }: { e: Echeance | null; code: string }) {
  const h = e?.hauteur?.haute;
  const mot = hauteurMot(h);
  if (!mot) return null;
  const atteint = seuilAtteint(h);
  const part = partRepere(h, STATION_BY_CODE[code]);
  return (
    <p
      title={seuilMot(h, code) ?? undefined}
      className={twMerge(
        "mt-0.5 text-xs tabular-nums",
        atteint ? "font-semibold text-[#5b21b6]" : "text-muted",
      )}
    >
      <span className="whitespace-nowrap">jusqu’à {mot}</span>
      {part && (
        <span
          className={twMerge(
            "block whitespace-nowrap",
            atteint ? undefined : "font-medium text-fg",
          )}
        >
          {part.texte}
          {atteint && h?.seuil && h.seuil !== part.cle
            ? ` · ${h.seuil.replace("au_moins_", "≥ ")}`
            : ""}
        </span>
      )}
    </p>
  );
}

/* ---------- Vigicrues (prévision officielle, lue à part) ---------- */

function vigiKind(v: VigiPrevision | null | undefined) {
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

function VigiChip({ v }: { v: VigiPrevision | null | undefined }) {
  const k = vigiKind(v);
  const serie = v?.debit ?? v?.hauteur ?? null;
  if (k === "en_cours" && serie?.max) {
    const unit = serie.unite.includes("m3") || serie.unite.includes("m³") ? "m³/s" : "m";
    return (
      <span
        title={v!.libelle}
        className="inline-flex whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold text-white"
        style={{ background: VIGI_COLOR }}
      >
        max {fr(serie.max.valeur, 1)} {unit}
      </span>
    );
  }
  const text = {
    en_cours: "en cours",
    echue: "échue",
    rien: "rien en cours",
    sans: "pas de prévision",
    non_lue: "non lue",
  }[k];
  return (
    <span
      className={twMerge("text-xs", k === "non_lue" ? "font-semibold text-warn" : "text-muted")}
    >
      {text}
    </span>
  );
}

/* ---------- Épisode fictif ---------- */

function fictif(pack: PrevisionJ0Pack): PrevisionJ0Pack {
  const mk = (s: StationJ0, w: number, k: number, jour: string): Echeance => {
    const p = Math.min(0.92, Math.max(0.01, Math.pow(w, 1.4) * k));
    const q99 = s.q99 ?? 10;
    // Hauteurs fictives, situées par rapport aux repères comme le fait le connecteur.
    const st = STATION_BY_CODE[s.code];
    const ref = st?.s1 ?? st?.s2 ?? st?.s3 ?? null;
    const haut = (m: number): Hauteur => {
      const passe = (["s3", "s2", "s1"] as const).find((k) => st?.[k] != null && m >= st[k]!);
      const sous = (["s1", "s2", "s3"] as const).find((k) => st?.[k] != null && m < st[k]!);
      return {
        m: +m.toFixed(2),
        auMoins: null,
        moinsDe: null,
        seuil: passe ?? (sous ? `sous_${sous}` : "indetermine"),
        motif: null,
      };
    };
    const hHaute = ref == null ? null : ref * (0.3 + 0.9 * p);
    return {
      jour,
      probabilite: p,
      classe: classeOf(p)!.key,
      debitMedian: q99 * (0.2 + 1.0 * p),
      debitHaut: q99 * (0.35 + 1.4 * p),
      hauteur: hHaute == null ? null : { mediane: haut(hHaute * 0.8), haute: haut(hHaute) },
      facteurs:
        p >= 0.5
          ? ["pluie à venir", "sols gorgés", "rivière déjà haute", "dépression"]
          : p >= 0.3
            ? ["pluie à venir", "sols gorgés"]
            : p >= 0.1
              ? ["pluie à venir"]
              : [],
    };
  };
  return {
    ...pack,
    mer: {
      demain: { ...pack.mer.demain, indiceMaree: 96, pressionMin: 984, ventMer: 55, surcote: 41 },
      apresDemain: {
        ...pack.mer.apresDemain,
        indiceMaree: 101,
        pressionMin: 991,
        ventMer: 40,
        surcote: 28,
      },
    },
    stations: pack.stations.map((s) => {
      const st = STATION_BY_CODE[s.code];
      const w = Math.min(1, Math.max(0, (-2.1 - (st?.lon ?? -2.5)) / 1.4));
      return {
        ...s,
        disponible: true,
        pluie: Object.fromEntries(
          Object.keys(s.pluie).map((d, i) => [d, [3, 12, 28, 14][i]! * (0.4 + w)]),
        ),
        demain: mk(s, w, 0.95, pack.jours.demain),
        apresDemain: mk(s, w, 0.75, pack.jours.apres_demain),
      };
    }),
    estuaires: pack.estuaires.map((e, i) => {
      const f = (n: number): EstuaireJour => ({
        ...e.demain,
        facteurs: ["rivière amont haute", "pleine mer de vives-eaux", "surcote"].slice(0, n),
        niveau: [
          "rien de notable",
          "un facteur",
          "concomitance à surveiller",
          "concomitance marquée",
        ][n]!,
      });
      return {
        ...e,
        demain: f([3, 2, 3, 1, 1, 0, 0][i] ?? 0),
        apresDemain: f([2, 2, 2, 1, 0, 0, 0][i] ?? 0),
      };
    }),
  };
}

/* ---------- Données ---------- */

function usePrevision() {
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

/* ---------- Étapes ---------- */

function StepCard({
  n,
  title,
  children,
  violet,
}: {
  n: number;
  title: string;
  children: ReactNode;
  violet?: boolean;
}) {
  return (
    <div
      className={twMerge(
        "flex-1 rounded-xl border-2 bg-surface p-3",
        violet ? "border-[#8b5cf6]" : "border-navy/40",
      )}
    >
      <h3 className="flex items-center gap-2 text-sm font-bold text-fg">
        <StepDot n={n} violet={violet} />
        {title}
      </h3>
      <div className="mt-2 space-y-1.5 text-xs leading-relaxed text-fg">{children}</div>
    </div>
  );
}

function StepDot({ n, violet }: { n: number; violet?: boolean }) {
  return (
    <span
      className={twMerge(
        "inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white",
        violet ? "bg-[#6d28d9]" : "bg-navy",
      )}
    >
      {n}
    </span>
  );
}

function StepArrow() {
  return (
    <div className="flex shrink-0 items-center justify-center text-muted" aria-hidden="true">
      <ArrowRight className="hidden size-6 md:block" />
      <ArrowDown className="size-5 md:hidden" />
    </div>
  );
}

function Frise({ pack }: { pack: PrevisionJ0Pack }) {
  const j = pack.jours;
  const cells = [
    { d: j.hier, t: "hier", what: "débit connu", style: "border-navy/40 bg-[#e8eef5]" },
    {
      d: j.aujourdhui,
      t: "aujourd’hui",
      what: "prévision émise",
      style: "border-fg bg-surface ring-2 ring-fg ring-offset-1",
    },
    {
      d: j.demain,
      t: "demain · +24 h",
      what: "prévu",
      style: "border-[#8b5cf6] bg-[#ede9fe] text-[#2e1065]",
    },
    {
      d: j.apres_demain,
      t: "après-demain · +48 h",
      what: "prévu",
      style: "border-[#8b5cf6] bg-[#ede9fe] text-[#2e1065]",
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
      {cells.map((c) => (
        <div key={c.d} className={twMerge("rounded-lg border-2 px-2 py-1.5 text-center", c.style)}>
          <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">{c.t}</p>
          <p className="text-sm font-bold">{dayFmt(c.d)}</p>
          <p className="text-[11px] leading-tight">{c.what}</p>
        </div>
      ))}
    </div>
  );
}

function Steps({ pack }: { pack: PrevisionJ0Pack }) {
  const dispo = pack.stations.filter((s) => s.disponible);
  const estimes = dispo.filter((s) => s.debits[0]?.origine === "estimé temps réel").length;
  const pluieMax = Math.max(
    0,
    ...dispo.map(
      (s) =>
        (s.pluie[pack.jours.aujourdhui] ?? 0) +
        (s.pluie[pack.jours.demain] ?? 0) +
        (s.pluie[pack.jours.apres_demain] ?? 0),
    ),
  );
  const solsMoy = dispo.filter((s) => s.sols != null);
  const sm = solsMoy.length ? solsMoy.reduce((a, s) => a + s.sols!, 0) / solsMoy.length : null;
  const alerte = (j: Jour) =>
    dispo.filter((s) => (probaOf(s, j) ?? 0) >= pack.evaluation.annonces.seuil);
  const m = pack.mer;
  return (
    <section aria-label="Comment la prévision est faite" className="space-y-2">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
        Comment la prévision d’aujourd’hui est faite
      </h2>
      <div className="flex flex-col gap-2 md:flex-row md:items-stretch">
        <StepCard n={1} title="Entrées : la situation d’aujourd’hui et la météo prévue">
          <p>
            <strong>Rivières</strong> : débit maximal d’hier ({dayFmt(pack.jours.hier)}) et des deux
            jours d’avant,{" "}
            {estimes
              ? `estimé à partir des mesures en temps réel pour ${estimes} station${estimes > 1 ? "s" : ""}`
              : "débits validés"}
            .
          </p>
          <p>
            <strong>Sols</strong> : pluie des 10 et 30 derniers jours, humidité des sols
            {sm != null ? ` (en moyenne ${fr(sm * 100, 0)} % d’eau dans le premier mètre)` : ""}.
          </p>
          <p>
            <strong>Pluie prévue</strong> (Météo-France) aujourd’hui, demain et après-demain :
            jusqu’à <strong>{mm(pluieMax)} mm</strong> au total selon les stations.
          </p>
          <p>
            <strong>Mer</strong> :{" "}
            {m.demain.indiceMaree >= 90
              ? "grande marée"
              : m.demain.indiceMaree < 55
                ? "petite marée"
                : "marée moyenne"}{" "}
            (coefficient approché {m.demain.indiceMaree} demain, {m.apresDemain.indiceMaree}{" "}
            après-demain)
            {m.demain.surcote != null
              ? `, mer surélevée d’environ ${m.demain.surcote} cm demain par la basse pression et le vent`
              : ""}
            .
          </p>
        </StepCard>
        <StepArrow />
        <StepCard n={2} title="Le modèle : ce qui a suivi les situations passées">
          <p>
            Un modèle d’<strong>apprentissage automatique</strong> a appris, sur toutes les journées
            connues des 27 stations, <strong>ce qui a suivi</strong> les situations semblables :
            même débit, mêmes sols, même pluie, même mer. Chaque station compte depuis le début de
            ses mesures de débit : 1972 pour les plus anciennes, 2015 pour la plus récente.
          </p>
          <p>
            Les prévisions de pluie ne sont archivées que depuis 2024 : pour apprendre, la pluie « à
            venir » des années passées est la pluie qui est réellement tombée. Le jour même, c’est
            la pluie prévue par Météo-France.
          </p>
          <p>
            Il tient compte des <strong>combinaisons</strong> : forte pluie sur sols gorgés, mer
            haute et rivière haute, nombre de facteurs défavorables réunis.
          </p>
          <p className="text-muted">Il est réappris chaque matin avec les données de la veille.</p>
        </StepCard>
        <StepArrow />
        <StepCard
          n={3}
          title={`État prévu : ${dayFmt(pack.jours.demain)} et ${dayFmt(pack.jours.apres_demain)}`}
          violet
        >
          <p>
            Pour chaque station et chaque jour : le <strong>risque de rivière très haute</strong>{" "}
            (un débit que la rivière n’atteint que 3 à 4 jours par an, en général bien sous s1), le
            débit le plus fort attendu et la <strong>hauteur d’eau attendue</strong> à l’échelle,
            comparée aux plus fortes crues connues de la station (s1, s2, s3).
          </p>
          {(["demain", "apresDemain"] as const).map((j) => {
            const a = alerte(j);
            return (
              <p key={j} className="text-sm">
                <strong>{j === "demain" ? "Demain" : "Après-demain"}</strong> :{" "}
                {a.length ? (
                  <strong className="text-[#5b21b6]">
                    {a.length} station{a.length > 1 ? "s" : ""} à risque « Élevé » ou plus
                  </strong>
                ) : (
                  <>aucune station à risque « Élevé » ou plus</>
                )}
              </p>
            );
          })}
          <p className="text-muted">
            Au test, environ la moitié des débuts d’épisode ont été annoncés : un risque faible
            n’est pas une absence de risque.
          </p>
        </StepCard>
      </div>
    </section>
  );
}

/* ---------- Carte ---------- */

function ProbaMap({
  stations,
  jour,
  onPick,
}: {
  stations: StationJ0[];
  jour: Jour;
  onPick: (code: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<import("leaflet").Map | null>(null);
  const layer = useRef<import("leaflet").LayerGroup | null>(null);
  useEffect(() => {
    let off = false;
    void (async () => {
      const L = (await import("leaflet")).default;
      if (off || !host.current || map.current) return;
      const m = L.map(host.current, { zoomControl: false, scrollWheelZoom: false });
      L.tileLayer(BASEMAP.url, BASEMAP.options).addTo(m);
      const pts = Object.values(STATION_BY_CODE).map((s) => [s.lat, s.lon] as [number, number]);
      m.fitBounds(L.latLngBounds(pts), { padding: [18, 18] });
      map.current = m;
      layer.current = L.layerGroup().addTo(m);
      m.fire("ready");
    })();
    return () => {
      off = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    let off = false;
    const draw = async () => {
      const L = (await import("leaflet")).default;
      if (off || !layer.current) return;
      layer.current.clearLayers();
      for (const s of [...stations].sort(
        (a, b) => (probaOf(a, jour) ?? -1) - (probaOf(b, jour) ?? -1),
      )) {
        const st = STATION_BY_CODE[s.code];
        if (!st) continue;
        const e = echeanceOf(s, jour);
        const c = classeOf(e?.probabilite);
        const mk = L.circleMarker([st.lat, st.lon], {
          radius: 7 + 9 * Math.sqrt(e?.probabilite ?? 0),
          color: "#17324d",
          weight: 1.5,
          dashArray: c ? undefined : "3 3",
          fillColor: c?.fill ?? "#ffffff",
          fillOpacity: 0.95,
        });
        mk.bindTooltip(
          `<strong>${st.name}</strong><br>${st.river} · ${e && c ? `${c.phrase} le ${dayFmt(e.jour)}` : "prévision indisponible"}`,
          { direction: "top" },
        );
        mk.on("click", () => onPick(s.code));
        mk.addTo(layer.current);
      }
    };
    if (layer.current) void draw();
    else map.current?.once("ready", () => void draw());
    const t = setTimeout(() => void draw(), 400);
    return () => {
      off = true;
      clearTimeout(t);
    };
  }, [stations, jour, onPick]);
  return (
    <div
      ref={host}
      className="h-72 w-full overflow-hidden rounded-xl border border-border md:h-[26rem]"
    />
  );
}

/* ---------- Tableau ---------- */

function tendance(v: number | null | undefined) {
  if (v == null || !Number.isFinite(v)) return "";
  if (v >= 0.5) return "en hausse";
  if (v <= -0.5) return "en baisse";
  return "stable";
}

function StationRow({
  s,
  pack,
  vigi,
  showVigi,
  open,
  onToggle,
}: {
  s: StationJ0;
  pack: PrevisionJ0Pack;
  vigi: VigiPrevision | null | undefined;
  showVigi: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const snapshot = useApp((x) => x.snapshot);
  const st = STATION_BY_CODE[s.code];
  const obs = snapshot?.observations[s.code];
  const j = pack.jours;
  return (
    <>
      <tr
        id={`prev-${s.code}`}
        onClick={onToggle}
        aria-expanded={open}
        className={twMerge(
          "cursor-pointer border-t border-border align-middle hover:bg-surface-2",
          open && "bg-surface-2",
        )}
      >
        <td className="py-2 pl-3 pr-2">
          <div className="flex items-center gap-1.5">
            <ChevronDown
              className={twMerge(
                "size-4 shrink-0 text-muted transition-transform",
                open && "rotate-180",
              )}
            />
            <div className="min-w-0">
              <p className="font-medium text-fg md:truncate">{st?.name ?? s.nom}</p>
              <p className="text-xs text-muted md:truncate">{st?.river ?? s.coursEau}</p>
            </div>
          </div>
        </td>
        <td className="hidden px-2 py-2 text-xs tabular-nums md:table-cell">
          {isShown(obs) && obs?.heightM != null ? (
            <>
              <span className="font-semibold text-fg">{fmtM(obs.heightM)}</span>{" "}
              <span className="text-muted">{tendance(obs.trendCmH)}</span>
            </>
          ) : (
            <span className="text-muted">pas de mesure</span>
          )}
        </td>
        <td className="hidden px-2 py-2 text-center text-xs tabular-nums text-fg md:table-cell">
          {mm(s.pluie[j.aujourdhui])} · {mm(s.pluie[j.demain])} · {mm(s.pluie[j.apres_demain])}
        </td>
        {showVigi && (
          <td className="hidden px-2 py-2 md:table-cell">
            {vigiKind(vigi) === "en_cours" ? <VigiChip v={vigi} /> : null}
          </td>
        )}
        <td className="border-l border-border px-2 py-2 text-center">
          <ProbaChip e={s.demain} />
          <HauteurMini e={s.demain} code={s.code} />
        </td>
        <td className="border-l border-border px-2 py-2 pr-3 text-center">
          <ProbaChip e={s.apresDemain} />
          <HauteurMini e={s.apresDemain} code={s.code} />
        </td>
      </tr>
      {open && (
        <tr className="bg-surface-2">
          <td colSpan={6} className="px-4 pb-4 pt-1">
            <StationDetail s={s} pack={pack} vigi={vigi} />
          </td>
        </tr>
      )}
    </>
  );
}

function HauteurDetail({ e, code }: { e: Echeance; code: string }) {
  if (!e.hauteur) return null;
  const { mediane, haute } = e.hauteur;
  const hm = hauteurMot(mediane);
  const hh = hauteurMot(haute);
  if (!hh) {
    return (
      <p className="mt-1 text-xs text-muted">
        Hauteur attendue : non calculée{haute?.motif ? ` (${haute.motif})` : ""}.
      </p>
    );
  }
  const pos = seuilMot(haute, code);
  const part = partRepere(haute, STATION_BY_CODE[code]);
  return (
    <>
      <p className="mt-1 text-xs">
        Hauteur attendue à l’échelle : {hm ? `environ ${hm}, ` : ""}jusqu’à{" "}
        <strong className={seuilAtteint(haute) ? "text-[#5b21b6]" : undefined}>{hh}</strong>
        {pos ? ` : ${pos}` : ""}.
      </p>
      {part && (
        <p className="mt-1 text-xs">
          Soit <strong>{part.texte}</strong> (
          {part.crue ? `${part.crue.charAt(0).toLowerCase()}${part.crue.slice(1)} : ` : ""}
          {fmtM(part.ref)}){part.sansS1 ? " : cette station n’a pas de repère s1" : ""}.
        </p>
      )}
    </>
  );
}

function StationDetail({
  s,
  pack,
  vigi,
}: {
  s: StationJ0;
  pack: PrevisionJ0Pack;
  vigi: VigiPrevision | null | undefined;
}) {
  if (!s.disponible)
    return (
      <p className="text-sm text-muted">
        Prévision indisponible : {s.motif ?? "raison non donnée"}.
      </p>
    );
  const j = pack.jours;
  const hier = s.debits[0];
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {(["demain", "apresDemain"] as const).map((k) => {
        const e = echeanceOf(s, k);
        const c = classeOf(e?.probabilite);
        return (
          <div
            key={k}
            className="rounded-lg border border-[#8b5cf6] bg-surface p-3 text-sm text-fg"
          >
            <p className="font-semibold text-[#5b21b6]">
              {k === "demain" ? "Demain" : "Après-demain"}, {e ? longDay(e.jour) : ""}
            </p>
            {e && c ? (
              <>
                <p className="mt-2 flex flex-wrap items-center gap-2">
                  <ProbaChip e={e} big />
                  <span className="text-xs text-muted">{pct(e.probabilite)}</span>
                </p>
                <p className="mt-2 text-xs">
                  Débit attendu : environ {m3(e.debitMedian)}, jusqu’à {m3(e.debitHaut)}.
                </p>
                <HauteurDetail e={e} code={s.code} />
                {e.facteurs.length > 0 && (
                  <p className="mt-1 text-xs">
                    Ce qui pèse : <strong>{e.facteurs.join(", ")}</strong>.
                  </p>
                )}
              </>
            ) : (
              <p className="mt-2 text-muted">indisponible</p>
            )}
          </div>
        );
      })}
      <div className="rounded-lg border border-border bg-surface p-3 text-xs text-fg">
        <p className="text-sm font-semibold">Aujourd’hui</p>
        <p className="mt-2">
          Débit d’hier : {hier?.q != null ? m3(hier.q) : "indisponible"}
          {hier?.origine === "estimé temps réel" ? " (estimé)" : ""}
        </p>
        <p className="mt-1">
          Pluie des 10 derniers jours : {mm(s.pluieTombee.c10)} mm, des 30 derniers jours :{" "}
          {mm(s.pluieTombee.c30)} mm
        </p>
        <p className="mt-1">
          Pluie prévue : aujourd’hui {mm(s.pluie[j.aujourdhui])} mm, demain {mm(s.pluie[j.demain])}{" "}
          mm, après-demain {mm(s.pluie[j.apres_demain])} mm
        </p>
      </div>
      {vigiKind(vigi) === "en_cours" && vigi?.url && (
        <p className="text-xs md:col-span-3" style={{ color: VIGI_COLOR }}>
          <Landmark className="mr-1 inline size-3.5" />
          Prévision officielle Vigicrues en cours pour cette station : elle prime.{" "}
          <a
            href={vigi.url}
            target="_blank"
            rel="noreferrer"
            className="underline"
            onClick={(ev) => ev.stopPropagation()}
          >
            Voir sur Vigicrues <ExternalLink className="inline size-3" />
          </a>
        </p>
      )}
    </div>
  );
}

/* ---------- Estuaires ---------- */

const NIVEAU: Record<string, { mot: string; style: string }> = {
  "rien de notable": { mot: "rien de notable", style: "bg-[#dfe3ea] text-[#3b4754]" },
  "un facteur": { mot: "à suivre", style: "bg-[#e0f2fe] text-[#0c4a6e]" },
  "concomitance à surveiller": { mot: "à surveiller", style: "bg-[#38bdf8] text-[#082f49]" },
  "concomitance marquée": { mot: "risque marqué", style: "bg-[#0c4a6e] text-white" },
};
const FACTEUR_MOT: Record<string, string> = {
  "rivière amont haute": "rivière haute",
  "pleine mer de vives-eaux": "grande marée",
  surcote: "mer surélevée par la tempête",
};

function EstuaireCell({ e }: { e: EstuaireJour }) {
  if (!e.disponible) return <span className="text-xs text-muted">indisponible</span>;
  const n = NIVEAU[e.niveau];
  return (
    <div className="text-xs">
      <span className={twMerge("inline-flex rounded-md px-2 py-0.5 font-semibold", n?.style)}>
        {n?.mot ?? e.niveau}
      </span>
      {e.facteurs.length > 0 && (
        <p className="mt-0.5 text-muted">
          {e.facteurs.map((f) => FACTEUR_MOT[f] ?? f).join(" + ")}
        </p>
      )}
    </div>
  );
}

function Estuaires({ pack }: { pack: PrevisionJ0Pack }) {
  const notables = pack.estuaires.filter(
    (e) => e.demain.facteurs.length > 0 || e.apresDemain.facteurs.length > 0,
  );
  return (
    <section className="rounded-xl border border-border bg-surface p-4">
      <h2 className="flex flex-wrap items-center gap-2 text-sm font-bold text-fg">
        <Waves className="size-4 text-[#0c4a6e]" /> Embouchures : rivière haute et mer haute
        <span className="rounded-full bg-[#e0f2fe] px-2 py-0.5 text-xs font-semibold text-[#0c4a6e]">
          expérimental
        </span>
      </h2>
      {notables.length === 0 ? (
        <p className="mt-1 text-sm text-fg">
          Rien de notable demain ni après-demain sur les {pack.estuaires.length} embouchures
          suivies.
        </p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-1 text-left font-medium">Embouchure</th>
                <th className="py-1 text-left font-medium">Demain</th>
                <th className="py-1 text-left font-medium">Après-demain</th>
              </tr>
            </thead>
            <tbody>
              {notables.map((e: Estuaire) => (
                <tr key={e.nom} className="border-t border-border align-top">
                  <td className="py-1.5 pr-2">
                    <p className="font-medium text-fg">{e.nom}</p>
                    <p className="text-xs text-muted">{e.communes.join(", ")}</p>
                  </td>
                  <td className="py-1.5 pr-2">
                    <EstuaireCell e={e.demain} />
                  </td>
                  <td className="py-1.5">
                    <EstuaireCell e={e.apresDemain} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {notables.length < pack.estuaires.length && (
            <p className="mt-1 text-xs text-muted">
              Rien de notable sur les {pack.estuaires.length - notables.length} autres embouchures.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/* ---------- Évaluation ---------- */

const moisAn = (iso: string) =>
  iso
    ? new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(
        new Date(`${iso}T12:00:00Z`),
      )
    : "";

/** Limites de la prévision, en mots simples (reformulées depuis le connecteur). */
const LIMITES = [
  "Prévision expérimentale : elle ne remplace ni la vigilance ni les prévisions officielles Vigicrues, qui priment toujours.",
  "Un risque faible n’est pas une absence de risque : environ la moitié des débuts d’épisode n’ont pas été annoncés lors du test.",
  "« Rivière très haute » est un repère pour comparer les rivières entre elles, pas une crue historique, ni un seuil de débordement, ni un niveau de vigilance : la hauteur reste en général bien sous s1.",
  "La hauteur attendue est un ordre de grandeur : sa traduction depuis le débit n’a pas été testée sur les crues passées.",
  "Le débit d’hier est parfois encore provisoire (mesure du jour, pas encore vérifiée).",
  "Le coefficient de marée et la hausse de la mer due à la tempête sont estimés approximativement.",
];

function Evaluation({ pack }: { pack: PrevisionJ0Pack }) {
  const ev = pack.evaluation;
  const seuil = classeOf(ev.annonces.seuil);
  return (
    <section
      id="prev-a-lire"
      className="scroll-mt-4 rounded-xl border border-border bg-surface p-4 text-xs leading-relaxed text-fg"
    >
      <h3 className="text-sm font-semibold">Ce que vaut cette prévision</h3>
      <p className="mt-1">
        Elle a été testée sur les crues de {moisAn(ev.periode[0])} à {moisAn(ev.periode[1])}, avec
        les prévisions météo réellement émises à l’époque. Sur {ev.debuts} débuts d’épisode à{" "}
        {ev.stations} stations,{" "}
        <strong>{Math.round(ev.annonces.demain * 100)} % ont été annoncés la veille</strong> et{" "}
        <strong>{Math.round(ev.annonces.apres_demain * 100)} % deux jours avant</strong> (risque «{" "}
        {seuil?.label ?? "Élevé"} » ou plus), pour environ {fr(ev.faussesAlertes.demain, 0)} jours
        de fausse alerte par station et par an.
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
        {LIMITES.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      <p className="mt-2 text-muted">
        Source : connecteur Crues 22 ({pack.sources.join(" ; ")}).
        {pack.manquantes.length > 0 && ` Stations non lues : ${pack.manquantes.length}.`}
      </p>
    </section>
  );
}

/* ---------- Notice (tout ce qui explique, hors de l'écran principal) ---------- */

function NoticeBloc({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-3">
      <h4 className="text-sm font-semibold text-fg">{titre}</h4>
      <div className="mt-2 space-y-1.5 text-xs leading-relaxed text-fg">{children}</div>
    </div>
  );
}

function NoticePanel({
  id,
  pack,
  onClose,
}: {
  id: string;
  pack: PrevisionJ0Pack;
  onClose: () => void;
}) {
  const m = pack.mer;
  const seuil = classeOf(pack.evaluation.annonces.seuil);
  return (
    <section
      id={id}
      aria-labelledby={`${id}-titre`}
      className="space-y-3 rounded-xl border-2 border-navy bg-[#f7f9fb] p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 id={`${id}-titre`} className="flex items-center gap-2 text-base font-bold text-fg">
          <BookOpen className="size-5 text-navy" /> Notice
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer la notice"
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-muted hover:bg-surface-2"
        >
          <X className="size-3.5" /> Fermer
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <NoticeBloc titre="Ce que montre l’onglet">
          <p>
            Pour chaque station de mesure, le <strong>risque de rivière très haute</strong> demain
            et après-demain, et la <strong>hauteur d’eau attendue</strong> à l’échelle (sous la
            pastille). La prévision est émise aujourd’hui et recalculée chaque matin.
          </p>
          <p>
            <strong>Rivière très haute</strong> : la rivière dépasse un débit qu’elle n’atteint en
            moyenne qu’un jour sur cent, soit 3 à 4 jours par an. C’est un repère pour comparer les
            rivières entre elles, pas une crue historique : la hauteur reste en général bien sous
            s1, la plus basse des trois plus fortes crues connues. Un risque « Élevé » avec une
            hauteur sous s1 n’est donc pas une contradiction. Ce n’est ni un seuil de débordement ni
            un niveau de vigilance.
          </p>
          <ul className="space-y-1">
            {CLASSES.map((c) => (
              <li key={c.key} className="flex items-center gap-2">
                <span
                  className="inline-flex h-6 min-w-20 items-center justify-center rounded-md px-2 text-xs font-semibold"
                  style={{ background: c.fill, color: c.text }}
                >
                  {c.label}
                </span>
                {c.range}
              </li>
            ))}
          </ul>
          <p>
            Les tuiles du haut comptent les stations à partir de « {seuil?.label ?? "Élevé"} » :
            c’est le seuil évalué ci-dessous. Le violet n’est pas une couleur de vigilance.
          </p>
        </NoticeBloc>

        <NoticeBloc titre="Les dates">
          <Frise pack={pack} />
          <p>
            <strong>Hier</strong> : dernier débit connu des rivières (validé, ou estimé à partir des
            mesures en temps réel s’il n’est pas encore publié). <strong>Aujourd’hui</strong> : jour
            où la prévision est émise. <strong>Demain</strong> et <strong>après-demain</strong> :
            une prévision distincte pour chaque jour.
          </p>
          <p>
            Dans le tableau, la pluie prévue est donnée en millimètres pour aujourd’hui, demain et
            après-demain. Cliquer une station ouvre le détail : débit attendu, hauteur attendue, ce
            qui pèse, situation d’aujourd’hui.
          </p>
        </NoticeBloc>

        <NoticeBloc titre="La hauteur attendue">
          <p>
            Le débit attendu est traduit en <strong>hauteur d’eau à l’échelle</strong> de la
            station, d’après les hauteurs et les débits mesurés ensemble à cette station ces trois
            dernières années (toutes les années à défaut). Sous la pastille du tableau : le haut de
            la fourchette, mis en avant parce que c’est lui qui compte pour se préparer.
          </p>
          <p>
            Elle est comparée aux <strong>repères s1, s2, s3</strong> de la station : les hauteurs
            atteintes lors de ses trois plus fortes crues connues, publiées par le service de
            prévision des crues. Ce sont des repères historiques, pas des niveaux de vigilance.
          </p>
          <p>
            Sous la hauteur, le tableau donne sa part de <strong>s1</strong>, la plus basse de ces
            trois crues : « 40 % de s1 » veut dire que l’eau monterait jusqu’à 40 % de la hauteur
            atteinte lors de cette crue, mesurée à l’échelle. À 100 % ou plus, s1 est atteint. Une
            station sans repère s1 est comparée à s2, et le tableau l’écrit. Le détail de la station
            (touchez la ligne) nomme la crue et sa hauteur.
          </p>
          <p>
            Au-delà de la plus forte crue mesurée, rien n’est inventé : on lit seulement « plus de …
            m ». Sans mesures suffisantes, la hauteur n’est pas donnée. C’est un ordre de grandeur :
            cette traduction en hauteur n’a pas été testée sur les crues passées.
          </p>
        </NoticeBloc>
      </div>

      <Steps pack={pack} />

      <div className="grid gap-3 md:grid-cols-2">
        <NoticeBloc titre="Les embouchures (expérimental, non évalué)">
          <p>
            Une mer haute freine l’écoulement des rivières à leur embouchure. Les 27 stations sont
            toutes en amont de l’influence de la marée : c’est donc dans les estuaires que se joue
            la rencontre d’une rivière haute et d’une mer haute.
          </p>
          <p>
            Trois facteurs sont regardés : <strong>rivière haute</strong> en amont,{" "}
            <strong>grande marée</strong>, <strong>mer surélevée</strong> par la tempête (basse
            pression et vent de mer). Un facteur : « à suivre » ; deux : « à surveiller » ; trois :
            « risque marqué ».
          </p>
          <p>
            Demain : coefficient de marée approché {m.demain.indiceMaree}, mer surélevée d’environ{" "}
            {m.demain.surcote ?? "n.d."} cm. Après-demain : coefficient {m.apresDemain.indiceMaree},
            mer surélevée d’environ {m.apresDemain.surcote ?? "n.d."} cm.
          </p>
        </NoticeBloc>

        <NoticeBloc titre="En pratique">
          <p>
            <strong>La vigilance et les prévisions officielles Vigicrues priment.</strong> Quand
            Vigicrues publie une prévision pour une station, son maximum apparaît dans la colonne «
            Vigicrues » du tableau, avec un lien vers la prévision dans le détail de la station.
          </p>
          <p>
            Un risque faible n’est pas une absence de risque : au test, environ la moitié des débuts
            d’épisode n’ont pas été annoncés.
          </p>
          <p>
            La case « Voir avec un épisode fictif » montre l’affichage en période de crue avec des
            données inventées.
          </p>
        </NoticeBloc>
      </div>

      <Evaluation pack={pack} />
    </section>
  );
}

/* ---------- Vue ---------- */

export function PrevisionJ0View() {
  const { data, vigi, error, loading, load, nextAt } = usePrevision();
  const vigilance = useApp((x) => x.vigilance);
  const [jour, setJour] = useState<Jour>("demain");
  const [demo, setDemo] = useState(false);
  const [notice, setNotice] = useState(false);
  const [openCode, setOpenCode] = useState<string | null>(null);
  const pack = useMemo(() => (data && demo ? fictif(data) : data), [data, demo]);
  const pick = useCallback((code: string) => {
    setOpenCode(code);
    requestAnimationFrame(() =>
      document
        .getElementById(`prev-${code}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  }, []);

  if (!pack) {
    return (
      <div className="mx-auto max-w-5xl p-4 text-sm text-muted">
        {error ? `Prévision indisponible pour le moment (${error}).` : "Lecture de la prévision…"}
      </div>
    );
  }
  const j = pack.jours;
  const st = pack.stations;
  const seuil = pack.evaluation.annonces.seuil;
  const vigiEnCours = st.filter((s) => vigiKind(vigi[s.code]) === "en_cours");
  const showVigi = vigiEnCours.length > 0;
  const nom = (s: StationJ0) => STATION_BY_CODE[s.code]?.name ?? s.nom;

  // Regroupement par tronçon Vigicrues, tronçon le plus marqué d'abord.
  const groups = new Map<string, StationJ0[]>();
  for (const s of st) {
    const t = STATION_BY_CODE[s.code]?.troncon ?? "hors";
    groups.set(t, [...(groups.get(t) ?? []), s]);
  }
  const best = (s: StationJ0) =>
    Math.max(probaOf(s, "demain") ?? -1, probaOf(s, "apresDemain") ?? -1);
  const ordered = [...groups.entries()]
    .map(([t, list]) => ({
      t,
      list: [...list].sort((a, b) => best(b) - best(a)),
      max: Math.max(...list.map(best)),
    }))
    .sort((a, b) => b.max - a.max);

  const Tuile = ({ k }: { k: Jour }) => {
    const tri = [...st].sort((x, y) => (probaOf(y, k) ?? -1) - (probaOf(x, k) ?? -1));
    const eleve = tri.filter((s) => (probaOf(s, k) ?? 0) >= seuil);
    const possible = tri.filter((s) => (probaOf(s, k) ?? 0) >= 0.1);
    const liste = (eleve.length ? eleve : possible).slice(0, 3);
    const titre = eleve.length
      ? `Risque élevé : ${eleve.length} station${eleve.length > 1 ? "s" : ""}`
      : possible.length
        ? `Risque possible : ${possible.length} station${possible.length > 1 ? "s" : ""}`
        : "Risque faible partout";
    return (
      <div
        className={twMerge(
          "rounded-xl border-2 px-4 py-3",
          eleve.length
            ? "border-[#8b5cf6] bg-[#f5f3ff]"
            : possible.length
              ? "border-[#c4b5fd] bg-surface"
              : "border-border bg-surface",
        )}
      >
        <p className="text-xs font-semibold uppercase tracking-wide text-[#5b21b6]">
          {k === "demain" ? "Demain" : "Après-demain"} ·{" "}
          {longDay(k === "demain" ? j.demain : j.apres_demain)}
        </p>
        <p className="mt-1 text-2xl font-bold text-fg">{titre}</p>
        <p className="mt-0.5 text-sm text-muted">
          {liste.length
            ? `${liste.map(nom).join(", ")}${(eleve.length || possible.length) > liste.length ? "…" : ""}`
            : "Aucune station au-dessus du niveau « Faible »."}
        </p>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-3 p-4 pb-10">
      {demo && (
        <div
          role="status"
          className="rounded-xl border-2 border-dashed border-alert bg-[repeating-linear-gradient(135deg,#fff4f2,#fff4f2_12px,#ffffff_12px,#ffffff_24px)] px-4 py-2 text-sm font-semibold text-alert"
        >
          DONNÉES FICTIVES : épisode inventé pour montrer l’affichage. Rien de ce qui suit n’est une
          prévision.
        </div>
      )}

      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-fg">
            Risque de rivière très haute demain et après-demain
          </h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#ede9fe] px-2 py-0.5 text-xs font-semibold text-[#4c1d95]">
            <FlaskConical className="size-3.5" /> expérimental
          </span>
          <button
            type="button"
            aria-expanded={notice}
            aria-controls="prev-notice"
            onClick={() => setNotice((o) => !o)}
            className={twMerge(
              "inline-flex h-8 items-center gap-1.5 rounded-full border-2 border-navy px-3 text-sm font-semibold",
              notice ? "bg-navy text-white" : "bg-surface text-navy hover:bg-surface-2",
            )}
          >
            <BookOpen className="size-4" /> Notice
            <ChevronDown
              className={twMerge("size-4 transition-transform", notice && "rotate-180")}
            />
          </button>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted">
          Vigilance officielle{" "}
          {vigilance ? <LevelBadge level={vigilance.maxLevel} /> : <span>non lue</span>}
        </div>
      </header>

      {notice && <NoticePanel id="prev-notice" pack={pack} onClose={() => setNotice(false)} />}

      <p className="text-sm text-muted">
        Calculée une fois par jour, le matin. {prochainePrevision(pack.emission)}.
      </p>

      {pack.releveAncien && (
        <p className="flex gap-2 rounded-lg bg-[#fff4e8] px-3 py-2 text-xs font-semibold text-fg">
          <TriangleAlert className="size-4 shrink-0 text-warn" />
          {pack.releveAncien}
        </p>
      )}

      <section className="grid gap-3 md:grid-cols-2">
        <Tuile k="demain" />
        <Tuile k="apresDemain" />
      </section>

      <p
        className={twMerge(
          "flex items-center gap-1.5 text-sm",
          showVigi ? "font-semibold" : "text-muted",
        )}
        style={showVigi ? { color: VIGI_COLOR } : undefined}
      >
        <Landmark className="size-4 shrink-0" />
        {showVigi
          ? `Vigicrues prévoit une crue sur ${vigiEnCours.length} station${vigiEnCours.length > 1 ? "s" : ""} : ses prévisions officielles priment.`
          : Object.keys(vigi).length === 0
            ? "Prévisions officielles Vigicrues non lues."
            : Object.keys(vigi).length < st.length
              ? `Aucune prévision officielle Vigicrues en cours sur les ${Object.keys(vigi).length} stations lues (${st.length - Object.keys(vigi).length} non lues).`
              : "Aucune prévision officielle Vigicrues en cours."}
      </p>

      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            {(["demain", "apresDemain"] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={jour === k}
                onClick={() => setJour(k)}
                className={twMerge(
                  "h-8 rounded-full border px-3 font-medium",
                  jour === k
                    ? "border-navy bg-navy text-white"
                    : "border-border bg-surface text-fg hover:bg-surface-2",
                )}
              >
                {k === "demain"
                  ? `Demain ${dayFmt(j.demain)}`
                  : `Après-demain ${dayFmt(j.apres_demain)}`}
              </button>
            ))}
          </div>
          <Legende />
        </div>
        <ProbaMap stations={st} jour={jour} onPick={pick} />
      </section>

      <section className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-xs text-muted">
            <tr>
              <th className="py-2 pl-3 pr-2 text-left font-medium">Station</th>
              <th className="hidden px-2 py-2 text-left font-medium md:table-cell">
                Hauteur actuelle
              </th>
              <th className="hidden px-2 py-2 text-center font-medium md:table-cell">
                Pluie prévue (mm)
                <br />
                {dayFmt(j.aujourdhui)} · {dayFmt(j.demain)} · {dayFmt(j.apres_demain)}
              </th>
              {showVigi && (
                <th
                  className="hidden px-2 py-2 text-left font-medium md:table-cell"
                  style={{ color: VIGI_COLOR }}
                >
                  Vigicrues
                </th>
              )}
              <th className="border-l border-border px-2 py-2 text-center font-semibold text-[#5b21b6]">
                Demain
                <br />
                {dayFmt(j.demain)}
              </th>
              <th className="border-l border-border px-2 py-2 pr-3 text-center font-semibold text-[#5b21b6]">
                Après-demain
                <br />
                {dayFmt(j.apres_demain)}
              </th>
            </tr>
          </thead>
          {ordered.map(({ t, list }) => {
            const vt = vigilance?.troncons.find((x) => x.code === t);
            return (
              <tbody key={t}>
                <tr className="border-t border-border bg-[#f7f9fb]">
                  <td colSpan={6} className="px-3 py-1.5 text-xs font-semibold text-navy">
                    <span className="inline-flex items-center gap-2">
                      {t === "hors" ? "Autres rivières" : (vt?.name ?? t)}
                      {vt && <LevelBadge level={vt.level} compact />}
                    </span>
                  </td>
                </tr>
                {list.map((s) => (
                  <StationRow
                    key={s.code}
                    s={s}
                    pack={pack}
                    vigi={vigi[s.code]}
                    showVigi={showVigi}
                    open={openCode === s.code}
                    onToggle={() => setOpenCode(openCode === s.code ? null : s.code)}
                  />
                ))}
              </tbody>
            );
          })}
        </table>
      </section>

      <Estuaires pack={pack} />

      <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>
          Prévision expérimentale du {longDay(j.aujourdhui)}
          {pack.calculeLe ? `, calculée le ${stampParis(new Date(pack.calculeLe))}` : ""}. Elle ne
          remplace pas la vigilance officielle.
        </span>
        <span className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} />
            Voir avec un épisode fictif
          </label>
          {nextAt && <span>prochaine relecture à {clockParis(new Date(nextAt))}</span>}
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1 text-accent hover:underline"
          >
            <RefreshCw className={twMerge("size-3.5", loading && "animate-spin")} /> relire
          </button>
        </span>
      </footer>
    </div>
  );
}
