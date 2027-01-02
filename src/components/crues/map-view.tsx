import { useEffect, useRef, useState } from "react";
import { HARBORS, METEO_ZONES, STATIONS, MAP_CENTER, MAP_ZOOM } from "@/lib/crues/catalog";
import {
  dailyRain,
  depression,
  formatAge,
  harborMeteo,
  isFresh,
  isShown,
  nextShom,
  obsAgeMs,
  rainDays,
  stationLevel,
} from "@/lib/crues/client";
import {
  RAIN_STOPS,
  rainHex,
  rampCss,
  readableOn,
  surgeHex,
  vigiHex,
  type ColorStop,
} from "@/lib/crues/colors";
import { CLASSES, couleur, indiceTexte, jourSol, mot } from "@/lib/crues/sols-carte";
import { bulleMeteo } from "@/lib/crues/bulle-meteo";
import { fmtM, fr } from "@/lib/crues/format";
import { useApp } from "@/lib/crues/store";
import { clockParis, parisHourIso, parisParts, whenParis } from "@/lib/crues/time";
import type { MapOverlay, MeteoPackItem, SecoursMeteo } from "@/lib/crues/types";
import { calculsSecours } from "@/lib/crues/meteo-commune";
import { CONNECTEUR } from "@/lib/crues/meteo-carte";
import { activateOnKeys } from "@/lib/crues/keyboard";
import {
  etatPrevision,
  previsionExperimentale,
  type EtatPrevision,
} from "@/lib/crues/prevision-experimentale";

/**
 * Fond de carte : Plan IGN v2 de la Géoplateforme (IGN), licence ouverte, sans
 * clé. Lu en direct : un décor, pas une donnée du connecteur. Couleurs atténuées
 * en CSS (`.basemap`) pour laisser ressortir tronçons et stations.
 */
export const BASEMAP = {
  url:
    "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0" +
    "&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM" +
    "&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}",
  options: {
    attribution: '&copy; <a href="https://www.ign.fr/">IGN</a> – Géoplateforme',
    maxZoom: 18,
    className: "basemap",
  },
} as const;

function esc(s: string) {
  return s.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );
}

/** Étiquette compacte d'une couche : point coloré + valeur. */
/** Pastille entièrement colorée selon la valeur, texte blanc ou encre selon le fond (≥ 4,5:1). */
function tagHtml(color: string, text: string) {
  const { bg, fg } = readableOn(color);
  return `<div class="map-tag" style="background:${bg};color:${fg}">${esc(text)}</div>`;
}

const DEG = (v: number | null) => (v == null ? "n.d." : `${Math.round(v)} °C`);
const MM = (v: number | null) => (v == null ? "n.d." : `${fr(v, v < 10 ? 1 : 0)} mm`);

/**
 * Bulle d'une ville (couche Pluie) : la pastille donne le cumul du jour choisi,
 * la bulle ajoute le temps du moment et les prévisions des 5 jours.
 */
function rainTip(m: MeteoPackItem, nowIso: string, choisi: string, secours: boolean) {
  const today = parisParts().date;
  const b = bulleMeteo(m, nowIso, today, choisi);
  const maintenant =
    b.heure == null
      ? `<div class="bulle-muted">Temps du moment non disponible (prévision trop ancienne)</div>`
      : `${
          secours
            ? ""
            : `<div>Vers ${esc(b.heure.slice(11, 13))} h (prévu) : <strong>${DEG(b.temperature)}</strong>${
                b.rafales == null ? "" : `, rafales ${Math.round(b.rafales)} km/h`
              }</div>`
        }<div>Pluie : ${b.pluieHeure == null ? "n.d." : `${fr(b.pluieHeure, 1)} mm/h`}${
          b.pluie24h == null ? "" : `, <strong>${MM(b.pluie24h)}</strong> sur 24 h`
        }</div>`;
  const jours = b.jours
    .map((j) => {
      const nom = j.aujourdhui
        ? "Auj."
        : new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric" })
            .format(new Date(`${j.date}T12:00:00`))
            .replace(".", "");
      const { bg, fg } = readableOn(rainHex(j.pluie ?? 0));
      const pluie =
        j.pluie == null
          ? "n.d."
          : `<span class="bulle-mm" style="background:${bg};color:${fg}">${MM(j.pluie)}</span>`;
      return `<tr${j.choisi ? ' class="is-choisi"' : ""}><td>${esc(nom)}</td><td>${pluie}</td>${
        secours
          ? ""
          : `<td>${j.tmin == null && j.tmax == null ? "n.d." : `${DEG(j.tmin).replace(" °C", "")} / ${DEG(j.tmax)}`}</td>`
      }</tr>`;
    })
    .join("");
  return `<div class="bulle-meteo"><strong>${esc(m.name)}</strong> <span class="bulle-muted">· ${esc(m.zone)}</span>${maintenant}${
    jours
      ? `<table><thead><tr><th>Jour</th><th>Pluie prévue</th>${secours ? "" : "<th>Mini / maxi</th>"}</tr></thead><tbody>${jours}</tbody></table>`
      : ""
  }${
    secours
      ? `<div class="bulle-muted">Pluie de Météo-France lue en direct (secours d’Open-Meteo) : ni température ni vent.</div>`
      : ""
  }</div>`;
}

type Legend = {
  title: string;
  body: string;
  /** Échelle continue : dégradé, bornes régulièrement espacées dessous. */
  scale: ColorStop[] | null;
};

function overlayLegend(
  overlay: MapOverlay,
  t: {
    rainDate: string | undefined;
    depression: ReturnType<typeof depression>;
    /** Surcote du Shom : null = pas encore lue ; sinon lue ou non, avec la raison. */
    shom: { lu: boolean; error?: string } | null;
    /** Stations prévues lues / interrogées. */
    /** false : service des simulations non lu. */
    /** Prévision expérimentale Crues 22 : null = pas encore lue. */
    solsReady: boolean;
    rainReady: boolean;
    /** Pluie du secours Météo-France ; null = Open-Meteo. */
    secours: SecoursMeteo | null;
    solsNull: boolean;
    solsJour: string | null;
    meteoNull: boolean;
  },
): Legend | null {
  if (overlay === "sols") {
    return {
      title: t.solsJour ? `Sols · ${jourSol(t.solsJour, true)}` : "Sols",
      body: t.solsReady
        ? "Indice des sols de Météo-France à la ville de chaque secteur, dernier jour publié : 0 = sec, 1 = plein."
        : t.solsNull
          ? "Chargement…"
          : "Données sols indisponibles pour le moment.",
      scale: CLASSES.map((c, v) => ({ v, label: v === 0 ? "sec" : String(c.min).replace(".", ","), hex: c.hex })),
    };
  }
  if (overlay === "pluie") {
    const label = t.rainDate
      ? new Date(`${t.rainDate}T12:00:00`).toLocaleDateString("fr-FR", {
          weekday: "long",
          day: "numeric",
          month: "short",
        })
      : "";
    return {
      title: label ? `Pluie · ${label}` : "Pluie à 5 jours",
      body: t.rainReady
        ? t.secours
          ? `Cumul du jour prévu par Météo-France en direct, par zone, en secours : ${t.secours.pourquoi}. Pluie du ${calculsSecours(t.secours)} (heure de Paris).`
          : "Cumul du jour prévu par Open-Meteo, par zone."
        : t.meteoNull
          ? "Chargement…"
          : "Prévisions de pluie indisponibles pour le moment.",
      scale: RAIN_STOPS,
    };
  }
  if (overlay === "surcote") {
    const d = t.depression;
    if (t.shom?.lu) {
      return {
        title: d?.isLow ? `Surcote · Shom · dépression ${d.hpa.toFixed(0)} hPa` : "Surcote · modèle du Shom",
        body: "Surcote du modèle du Shom à la prochaine pleine mer de chaque port : pression et vent compris, houle non comptée. Touchez ou survolez un port : niveau d’eau total et, en contrôle, l’effet de la pression seule.",
        scale: null,
      };
    }
    return {
      title: d?.isLow ? `Dépression ${d.hpa.toFixed(0)} hPa` : "Surcote barométrique",
      body: d
        ? `${t.shom == null ? "Modèle du Shom en lecture… " : `Modèle du Shom non lu${t.shom.error ? ` (${t.shom.error})` : ""} : `}effet de la pression seule (baromètre inverse), par port. Ce n’est pas la surcote totale : vent et houle non comptés.`
        : "Pression non chargée — réessayer plus tard.",
      scale: null,
    };
  }
  return null;
}

/** Anneau d'une pastille selon qui prévoit la station ; rien tant que ce n'est pas lu. */
const ANNEAU: Record<EtatPrevision, string> = {
  vigicrues: "0 0 0 3px #ee7d1f",
  site: "0 0 0 3px #7c3aed",
  aucune: "",
  non_lue: "",
  lecture: "",
};

/** Légende des anneaux, toujours sur la carte. */
function LegendePrevisions() {
  const forecasts = useApp((s) => s.forecasts);
  const modele = useApp((s) => s.modelForecasts);
  const now = Date.now();
  const etats = STATIONS.map((st) => etatPrevision(st, forecasts, modele, now));
  const n = (e: EtatPrevision) => etats.filter((x) => x === e).length;
  const rond = "inline-block size-2.5 shrink-0 rounded-full bg-[#8a97a3]";
  return (
    <div
      role="group"
      aria-label="Prévisions sur la carte"
      className="rounded-[10px] border border-border bg-surface/95 px-3 py-2 text-xs text-fg shadow-sm"
    >
      <div className="font-semibold">Prévisions (anneaux)</div>
      <ul className="mt-1 space-y-1.5">
        <li className="flex items-center gap-2.5">
          <span aria-hidden className={`${rond} ring-2 ring-[#ee7d1f]`} />
          Vigicrues : {n("vigicrues") || "aucune en ce moment"}
        </li>
        <li className="flex items-center gap-2.5">
          <span aria-hidden className={`${rond} ring-2 ring-[#7c3aed]`} />
          Calcul du site, pas Vigicrues : {n("site")}
        </li>
        <li className="flex items-center gap-2.5">
          <span aria-hidden className={`${rond} outline-2 outline-offset-1 outline-dashed outline-[#52606d]`} />
          Aucune prévision à jour : {n("aucune")}
        </li>
      </ul>
      {n("lecture") > 0 && <p className="mt-1 text-muted">Lecture des prévisions…</p>}
      {n("non_lue") > 0 && (
        <p className="mt-1 font-semibold text-warn">Prévision non lue : {n("non_lue")} station(s)</p>
      )}
    </div>
  );
}

/** Aléa des PPR : du plus faible au plus fort, puis zone d'expansion des crues. */
const PPR_COLORS: Record<number, string> = {
  1: "#b9d6f2",
  2: "#6fa8dc",
  3: "#2f6fb3",
  4: "#183f73",
  5: "#9fd0c2",
};
const PPR_LEVELS: Record<number, string> = {
  1: "aléa faible",
  2: "aléa moyen",
  3: "aléa fort",
  4: "aléa très fort",
  5: "zone d’expansion",
};
let pprZones: Promise<GeoJSON.FeatureCollection> | null = null;
/** Étiquette courte : « PPRi-sm d’Erquy et Pléneuf-Val-André » → « PPR Erquy », « PPRL-i de la baie de Saint-Brieuc » → « PPR baie de St-Brieuc ». */
const shortPpr = (name: string) =>
  `PPR ${name
    .replace(/^PPR\S*\s+(?:de la |du |de |d’|d')?/i, "")
    .split(/ et | à |–|-en-Terre/)[0]!
    .replace("Saint-", "St-")}`;

/** `apercu` : image de la carte sur la page « Aujourd’hui » : stations et rivières seules, sans gestes. */
export function MapView({ apercu = false }: { apercu?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const stationsLayer = useRef<import("leaflet").LayerGroup | null>(null);
  const tronconLayer = useRef<import("leaflet").LayerGroup | null>(null);
  const radarLayer = useRef<import("leaflet").LayerGroup | null>(null);
  const overlayLayer = useRef<import("leaflet").LayerGroup | null>(null);
  const pprLayer = useRef<import("leaflet").LayerGroup | null>(null);
  const [ready, setReady] = useState(false);
  const [radarTime, setRadarTime] = useState<number | null>(null);
  const [radarErreur, setRadarErreur] = useState(false);

  const snapshot = useApp((s) => s.snapshot);
  const vigilance = useApp((s) => s.vigilance);
  const selected = useApp((s) => s.selected);
  const setSelected = useApp((s) => s.setSelected);
  const radar = useApp((s) => s.radar) && !apercu;
  const showPpr = useApp((s) => s.showPpr) && !apercu;
  const [pprState, setPprState] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const coucheChoisie = useApp((s) => s.mapOverlay);
  const mapOverlay = apercu ? "none" : coucheChoisie;
  const meteo = useApp((s) => s.meteo);
  const meteoSecours = useApp((s) => s.meteoSecours);
  const sols = useApp((s) => s.sols);
  const forecasts = useApp((s) => s.forecasts);
  const modelForecasts = useApp((s) => s.modelForecasts);
  const surcote = useApp((s) => s.surcote);
  const rainDay = useApp((s) => s.rainDay);
  const nowIso = parisHourIso();
  const days = rainDays(meteo);
  const activeRain = rainDay && days.some((d) => d.date === rainDay) ? rainDay : days[0]?.date;
  const dep = depression(meteo, nowIso);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !host.current || mapRef.current) return;
      // Zoom au quart de cran : sur un téléphone en hauteur, le zoom entier le plus
      // proche laissait le département sur 70 % de la largeur (avis du 27/12/2026).
      const map = L.map(host.current, {
        zoomControl: false,
        attributionControl: true,
        zoomSnap: 0.25,
        ...(apercu
          ? { dragging: false, touchZoom: false, doubleClickZoom: false, scrollWheelZoom: false, keyboard: false, boxZoom: false }
          : {}),
      }).setView(
        MAP_CENTER,
        MAP_ZOOM,
      );
      if (!apercu)
        L.control
          .zoom({ position: "bottomright", zoomInTitle: "Zoomer", zoomOutTitle: "Dézoomer" })
          .addTo(map);
      L.tileLayer(BASEMAP.url, BASEMAP.options).addTo(map);
      // Cadrage sur les 27 stations, sous le bouton « Couches ».
      map.fitBounds(L.latLngBounds(STATIONS.map((s) => [s.lat, s.lon] as [number, number])), {
        paddingTopLeft: [16, apercu ? 16 : 72],
        // En bas, la légende des prévisions.
        paddingBottomRight: [16, apercu ? 24 : 110],
        maxZoom: 10,
      });
      // Étiquettes des couches sous les stations : elles ne masquent jamais une pastille.
      map.createPane("zones").style.zIndex = "450";
      map.createPane("troncons").style.zIndex = "410";
      map.createPane("ppr").style.zIndex = "405";
      tronconLayer.current = L.layerGroup().addTo(map);
      pprLayer.current = L.layerGroup().addTo(map);
      radarLayer.current = L.layerGroup().addTo(map);
      overlayLayer.current = L.layerGroup().addTo(map);
      stationsLayer.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      setReady(true);
    })();
    return () => {
      cancelled = true;
      // Leaflet n’annule pas la fin d’un zoom animé d’une carte retirée.
      const map = mapRef.current as (import("leaflet").Map & { _animatingZoom?: boolean }) | null;
      if (map) map._animatingZoom = false;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [apercu]);

  useEffect(() => {
    const layer = stationsLayer.current;
    if (!ready || !layer) return;
    void import("leaflet").then((mod) => {
      const L = mod.default;
      layer.clearLayers();
      const now = Date.now();
      for (const st of STATIONS) {
        const level = stationLevel(st, snapshot, vigilance);
        const o = snapshot?.observations[st.code];
        const fresh = isFresh(o, now);
        const shown = isShown(o, now);
        const age = obsAgeMs(o?.date, now);
        const isSel = selected === st.code;
        const hasFc = !!forecasts?.stations[st.code];
        // Prévision expérimentale Crues 22 : seulement là où Vigicrues ne prévoit pas.
        const mf = previsionExperimentale(st, hasFc, modelForecasts);
        const prev = apercu ? "lecture" : etatPrevision(st, forecasts, modelForecasts, now);
        const dot = isSel ? 22 : prev === "vigicrues" || prev === "site" ? 18 : 16;
        // Station choisie : un halo de plus, sans effacer la couleur de l'anneau.
        const halo = isSel ? `0 0 0 ${ANNEAU[prev] ? 7 : 4}px rgb(23 50 77 / 0.35)` : "";
        const ombres = [ANNEAU[prev], halo].filter(Boolean).join(",");
        const ring = [
          ombres ? `box-shadow:${ombres}` : "",
          prev === "aucune" ? "outline:2px dashed #52606d;outline-offset:2px" : "",
        ]
          .filter(Boolean)
          .join(";");
        // Couleur = niveau du tronçon ; hors tronçon (Binic) : gris cerclé de bleu
        // marine, la mesure reste affichée. Mesure de 2 à 24 h : couleur gardée,
        // contour en tirets (ancienne, datée). Absente ou de plus de 24 h : anneau gris.
        const cls = [
          "station-pin",
          snapshot && !shown ? "is-stale" : "",
          snapshot && shown && !fresh ? "is-old" : "",
          st.troncon ? "" : "is-off",
        ]
          .filter(Boolean)
          .join(" ");
        const fill = st.troncon ? vigiHex(level) : "#8a97a3";
        const icon = L.divIcon({
          className: "station-marker",
          iconSize: [30, 30],
          iconAnchor: [15, 15],
          html: `<div class="${cls}" style="width:${dot}px;height:${dot}px;background:${fill};${ring}"></div>`,
        });
        const h = o?.heightM;
        const vmax = forecasts?.stations[st.code]?.points.reduce(
          (m, p) => Math.max(m, p.max),
          -Infinity,
        );
        const stateLine = !snapshot
          ? ""
          : fresh
            ? ` · <strong>${fmtM(h)}</strong>${o?.trendLabel ? ` · ${o.trendLabel}` : ""}`
            : shown && age != null
              ? ` · <strong>${fmtM(h)}</strong>${o?.trendLabel ? ` · ${o.trendLabel}` : ""}<br/>Mesure de ${whenParis(new Date(o!.date!))}, il y a ${formatAge(age)}`
              : age != null
              ? `<br/>Pas de mesure depuis ${formatAge(age)}${h == null ? "" : ` (dernière : ${fmtM(h)})`}`
              : "<br/>Aucune mesure lue";
        const marker = L.marker([st.lat, st.lon], {
          icon,
          title: st.name,
          alt: st.name,
          keyboard: !apercu,
          riseOnHover: true,
          zIndexOffset: isSel ? 1000 : hasFc ? 800 : 0,
        });
        marker.bindTooltip(
          `<strong>${esc(st.name)}</strong><br/>${esc(st.river)}${stateLine}${
            st.troncon ? "" : "<br/>Sans niveau de vigilance"
          }${
            prev === "vigicrues" && vmax != null && Number.isFinite(vmax)
              ? `<br/>Prévision Vigicrues : jusqu’à ${fmtM(vmax)}`
              : prev === "site" && mf?.plusHaute
                ? `<br/>Calcul du site (pas Vigicrues) : jusqu’à ${fmtM(mf.plusHaute.centrale.m)}, haute ${fmtM(mf.plusHaute.haute.m)}`
                : prev === "aucune"
                  ? "<br/>Aucune prévision à jour"
                  : prev === "non_lue"
                    ? "<br/>Prévision non lue"
                    : ""
          }`,
          { direction: "top", offset: [0, -10], opacity: 1 },
        );
        marker.on("click", () => setSelected(st.code));
        marker.addTo(layer);
        if (!apercu)
          activateOnKeys(marker.getElement(), `Fiche de la station ${st.name}`, () =>
            setSelected(st.code),
          );
      }
    });
  }, [snapshot, vigilance, selected, setSelected, ready, forecasts, modelForecasts, apercu]);

  useEffect(() => {
    const layer = tronconLayer.current;
    if (!ready || !layer) return;
    void import("leaflet").then((mod) => {
      const L = mod.default;
      layer.clearLayers();
      for (const tr of snapshot?.troncons ?? []) {
        if (!tr.geometry) continue;
        // Niveau du bulletin officiel s'il est lu, sinon celui du flux des tracés.
        const official = vigilance?.troncons.find((v) => v.code === tr.code)?.level;
        const lvl = official != null && official >= 0 ? official : tr.level;
        // Liseré blanc sous le trait : le tronçon reste lisible sur le fond de carte.
        L.geoJSON(tr.geometry as never, {
          pane: "troncons",
          interactive: false,
          style: { color: "#ffffff", weight: lvl > 0 ? 9 : 7, opacity: 0.9 },
        }).addTo(layer);
        L.geoJSON(tr.geometry as never, {
          pane: "troncons",
          style: { color: vigiHex(lvl), weight: lvl > 0 ? 5 : 3.5, opacity: 0.95 },
        })
          .bindTooltip(esc(tr.name), { sticky: true })
          .addTo(layer);
      }
    });
  }, [snapshot, vigilance, ready]);

  useEffect(() => {
    const layer = radarLayer.current;
    if (!ready || !layer) return;
    layer.clearLayers();
    setRadarTime(null);
    setRadarErreur(false);
    if (!radar) return;
    let stop = false;
    let timer: number | undefined;
    void (async () => {
      const L = (await import("leaflet")).default;
      try {
        const res = await fetch(`${CONNECTEUR}/commun/radar.json`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { tuiles: string; zoom_max: number; images: Array<{ time: number; id: string }> };
        if (stop) return;
        const frames = json.images ?? [];
        if (!frames.length) throw new Error("radar sans image");
        const url = (f: { id: string }) => `${CONNECTEUR}${json.tuiles.replace("{id}", f.id)}`;
        const tile = L.tileLayer(url(frames[0]!), {
          opacity: 0.6,
          zIndex: 400,
          maxNativeZoom: json.zoom_max,
          maxZoom: 19,
          attribution: 'Radar : <a href="https://www.rainviewer.com/">RainViewer</a>',
        });
        tile.addTo(layer);
        let i = 0;
        const tick = () => {
          const f = frames[i]!;
          tile.setUrl(url(f));
          setRadarTime(f.time);
          i = (i + 1) % frames.length;
        };
        tick();
        timer = window.setInterval(tick, 600);
      } catch {
        if (!stop) setRadarErreur(true);
      }
    })();
    return () => {
      stop = true;
      if (timer != null) window.clearInterval(timer);
      layer.clearLayers();
    };
  }, [radar, ready]);

  // Zones d'aléa des 11 PPR : fichier du connecteur (son scripts/ppr-zones.py), lu à la première activation.
  useEffect(() => {
    const layer = pprLayer.current;
    if (!ready || !layer) return;
    layer.clearLayers();
    if (!showPpr) return;
    let stop = false;
    setPprState("loading");
    void (async () => {
      const L = (await import("leaflet")).default;
      try {
        pprZones ??= fetch(`${CONNECTEUR}/carte/zones-ppr.json`).then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        });
        const geo = await pprZones;
        if (stop) return;
        const groups: Record<string, { name: string; bounds: import("leaflet").LatLngBounds }> = {};
        L.geoJSON(geo, {
          pane: "ppr",
          style: (f) => ({
            pane: "ppr",
            // Contour fin : les petites zones restent visibles sur le fond de carte clair.
            color: "#183f73",
            weight: 0.8,
            opacity: 0.7,
            fillColor: PPR_COLORS[(f?.properties?.n as number) ?? 1] ?? PPR_COLORS[1],
            fillOpacity: 0.65,
          }),
          onEachFeature: (f, l) => {
            const p = f.properties as { ppr: string; gaspar: string; n: number; phen: string };
            l.bindTooltip(
              `<strong>${esc(p.ppr)}</strong><br/>${PPR_LEVELS[p.n] ?? "aléa"} · ${p.phen === "submersion" ? "submersion marine" : "débordement de cours d’eau"}`,
              { sticky: true },
            );
            const g = (groups[p.gaspar] ??= { name: p.ppr, bounds: L.latLngBounds([]) });
            g.bounds.extend((l as import("leaflet").Polygon).getBounds());
          },
        }).addTo(layer);
        // À l'échelle du département les zones sont minuscules : une étiquette par PPR,
        // qui cadre la carte sur ses zones.
        for (const g of Object.values(groups)) {
          if (!g.bounds.isValid()) continue;
          L.marker(g.bounds.getCenter(), {
            pane: "zones",
            icon: L.divIcon({ className: "", iconSize: [0, 0], html: tagHtml(PPR_COLORS[3]!, shortPpr(g.name)) }),
            title: `${g.name} : voir les zones`,
          })
            .on("click", () => mapRef.current?.fitBounds(g.bounds, { padding: [40, 40], maxZoom: 15 }))
            .addTo(layer);
        }
        setPprState("ok");
      } catch {
        pprZones = null;
        if (!stop) setPprState("error");
      }
    })();
    return () => {
      stop = true;
      layer.clearLayers();
    };
  }, [showPpr, ready]);

  useEffect(() => {
    const layer = overlayLayer.current;
    if (!ready || !layer) return;
    let stop = false;
    void import("leaflet").then((mod) => {
      if (stop) return;
      const L = mod.default;
      layer.clearLayers();
      // Écran tactile (téléphone) : pas de survol, le détail s'ouvre en bulle au toucher.
      const touch = typeof window !== "undefined" && window.matchMedia?.("(hover: none)").matches;
      // Bulle large (pluie) : à côté de la pastille plutôt qu'au-dessus, pour ne pas
      // passer sous les boutons de couches ; sur téléphone, recadrée sous ces boutons.
      const tag = (lat: number, lon: number, html: string, tip: string, large = false) => {
        const m = L.marker([lat, lon], {
          pane: "zones",
          icon: L.divIcon({ className: "", iconSize: [0, 0], html }),
          keyboard: false,
        });
        if (touch)
          m.bindPopup(tip, {
            offset: [0, -8],
            closeButton: true,
            autoPanPadding: [16, 80],
            ...(large ? { autoPanPaddingTopLeft: [12, 132] as [number, number] } : {}),
          });
        else if (large) m.bindTooltip(tip, { direction: "auto", offset: [0, 0] });
        else m.bindTooltip(tip, { direction: "top", offset: [0, -12] });
        return m.addTo(layer);
      };
      if (mapOverlay === "sols") {
        for (const s of sols ?? []) {
          const z = METEO_ZONES.find((m) => m.id === s.id);
          if (!z) continue;
          tag(
            z.lat,
            z.lon,
            tagHtml(
              couleur(s.v),
              indiceTexte(s.v),
            ),
            `<strong>${esc(z.name)}</strong> · ${
              s.v == null || !s.jour ? "indice non lu" : `sol ${esc(mot(s.v))}, indice ${indiceTexte(s.v)} le ${esc(jourSol(s.jour))}`
            }`,
          );
        }
      }
      if (mapOverlay === "pluie" && activeRain) {
        for (const m of meteo ?? []) {
          const z = METEO_ZONES.find((x) => x.id === m.id);
          if (!z) continue;
          const mm = dailyRain(m, activeRain);
          tag(
            z.lat,
            z.lon,
            tagHtml(rainHex(mm), `${fr(mm, mm < 10 ? 1 : 0)} mm`),
            rainTip(m, nowIso, activeRain, meteoSecours != null),
            true,
          );
        }
      }
      if (mapOverlay === "surcote") {
        const cm = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)} cm`;
        const utcNow = new Date().toISOString();
        // Tous les ports, météo lue ou non : la surcote du Shom ne dépend pas d'Open-Meteo.
        const withMeteo = new Map(harborMeteo(meteo, nowIso).map((x) => [x.id, x]));
        for (const port of HARBORS) {
          const h = withMeteo.get(port.id) ?? { ...port, surgeCm: null, pressure: null, gust: null, onshore: false };
          const baro = h.surgeCm == null ? "n.d." : cm(h.surgeCm);
          const shom = surcote?.lu ? nextShom(surcote, h.id, utcNow) : null;
          if (shom?.shomCm != null) {
            // Shom en référence ; surcote barométrique en contrôle, jamais ajoutée au niveau total.
            const pmHeure = whenParis(new Date(shom.t));
            tag(
              h.lat,
              h.lon,
              tagHtml(surgeHex(shom.shomCm), cm(shom.shomCm)),
              `<strong>${esc(h.name)}</strong> · pleine mer ${esc(pmHeure)}<br/>Surcote du Shom ${cm(shom.shomCm)} (pression et vent)${
                shom.totalM == null ? "" : `<br/>Niveau d’eau total ${fr(shom.totalM, 2)} m au-dessus du niveau moyen${shom.picT ? ` vers ${esc(clockParis(new Date(shom.picT)))}` : ""}`
              }<br/>Contrôle, pression seule : ${shom.baroCm == null ? "n.d." : cm(shom.baroCm)}${
                shom.hpa == null ? "" : ` (${shom.hpa} hPa)`
              }${shom.lieu ? `<br/><span style="opacity:.75">Modèle lu ${esc(shom.lieu)}</span>` : ""}`,
            );
            continue;
          }
          tag(
            h.lat,
            h.lon,
            tagHtml(surgeHex(h.surgeCm ?? 0), baro),
            `<strong>${esc(h.name)}</strong><br/>${h.surgeCm == null ? "n.d." : `Surcote baro. ${baro}`}${
              h.pressure == null ? "" : ` · ${h.pressure.toFixed(0)} hPa`
            }${surcote?.lu ? "<br/>Modèle du Shom non lu pour ce port : pression seule" : ""}${
              h.onshore && (h.gust ?? 0) >= 45 ? "<br/>Vent de mer — surcote réelle possiblement plus forte" : ""
            }`,
          );
        }
      }
    });
    return () => {
      stop = true;
      layer.clearLayers();
    };
  }, [ready, mapOverlay, sols, meteo, meteoSecours, activeRain, nowIso, surcote]);

  // Station choisie : amenée dans la partie de carte que la fiche ne couvre pas
  // (au-dessus du panneau du bas sur mobile, à gauche du panneau sur grand écran).
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !selected || !map) return;
    const st = STATIONS.find((s) => s.code === selected);
    if (!st) return;
    const size = map.getSize();
    const wide = size.x >= 768;
    const zoom = map.getZoom();
    const pt = map.project([st.lat, st.lon], zoom);
    const shifted = pt.add([wide ? 210 : 0, wide ? 0 : size.y * 0.3]);
    map.panTo(map.unproject(shifted, zoom), { animate: true });
  }, [selected, ready]);

  const legend = overlayLegend(mapOverlay, {
    rainDate: activeRain,
    depression: dep,
    shom: surcote ? { lu: surcote.lu, error: surcote.error } : null,
    solsReady: !!sols?.some((s) => s.v != null),
    rainReady: !!meteo?.length,
    secours: meteoSecours,
    solsNull: sols == null,
    solsJour: sols?.map((s) => s.jour).filter((j) => j != null).sort().at(-1) ?? null,
    meteoNull: meteo == null,
  });

  return (
    <div className="relative isolate z-0 h-full w-full">
      <div ref={host} className="h-full w-full" aria-label="Carte des stations et des tronçons" />
      {!ready && (
        <div className="absolute inset-0 grid place-items-center text-sm text-muted">
          Chargement de la carte…
        </div>
      )}
      {!apercu && (
        <div className="pointer-events-none absolute bottom-6 left-3 z-20 flex max-w-[260px] flex-col gap-2">
          <LegendePrevisions />
          {showPpr && (
            <div className="rounded-[10px] border border-border bg-surface/95 px-3 py-2 text-xs text-muted shadow-sm">
              <div className="font-semibold text-fg">Zones inondables (plans de prévention)</div>
              <p className="mt-0.5 leading-snug">
                {pprState === "loading"
                  ? "Chargement des 11 plans…"
                  : pprState === "error"
                    ? "Zones non chargées."
                    : "11 plans de prévention des inondations des Côtes-d’Armor, dont 2 pour la mer : crue de référence, pas la situation du jour. Le plan fait foi."}
              </p>
              <div className="mt-2 flex items-start gap-0.5">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="flex flex-1 flex-col items-center gap-0.5">
                    <div
                      className="h-2 w-full rounded-sm"
                      style={{ background: PPR_COLORS[n], opacity: 0.8 }}
                    />
                    <span className="text-xs">{PPR_LEVELS[n]!.replace("aléa ", "")}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {radar && radarTime != null && (
            <div className="rounded-[10px] border border-border bg-surface/95 px-3 py-1.5 text-xs text-fg shadow-sm">
              Radar RainViewer · {clockParis(new Date(radarTime * 1000))}
              {Date.now() - radarTime * 1000 > 3600_000 ? " · image ancienne" : ""}
            </div>
          )}
          {radar && radarErreur && (
            <div className="rounded-[10px] border border-border bg-surface/95 px-3 py-1.5 text-xs text-warn shadow-sm">
              Radar de pluie non lu : cela ne veut pas dire qu’il ne pleut pas.
            </div>
          )}
          {legend && (
            <div className="rounded-[10px] border border-border bg-surface/95 px-3 py-2 text-xs text-muted shadow-sm">
              <div className="font-semibold text-fg">{legend.title}</div>
              <p className="mt-0.5 leading-snug">{legend.body}</p>
              {legend.scale && (
                <div className="mt-2">
                  <div
                    className="h-2 w-full rounded-sm"
                    style={{ background: rampCss(legend.scale) }}
                  />
                  <div className="relative mt-0.5 h-4">
                    {legend.scale.map((s, i, all) => {
                      const at = (i / (all.length - 1)) * 100;
                      return (
                        <span
                          key={s.label}
                          className="absolute top-0 text-xs whitespace-nowrap tabular-nums"
                          style={
                            i === 0
                              ? { left: 0 }
                              : i === all.length - 1
                                ? { right: 0 }
                                : { left: `${at}%`, transform: "translateX(-50%)" }
                          }
                        >
                          {s.label}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
