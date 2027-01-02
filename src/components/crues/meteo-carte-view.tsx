/**
 * Onglet Météo : carte des communes coloriée par la pluie prévue (un jour au
 * choix ou le cumul des 4 jours), comme la carte d'Eau 22, ou, au bouton
 * « Vent », par le vent moyen le plus fort du jour selon l'échelle de
 * Beaufort, avec des flèches pour le sens du vent et la rafale la plus forte
 * en km/h. Un clic sur une commune ouvre la pluie de chaque heure et le vent
 * prévus à cet endroit.
 * Données et règles : src/lib/crues/meteo-carte.ts.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { FeatureCollection, Geometry } from "geojson";
import { BarChart, LineChart } from "./charts";
import { BASEMAP } from "./map-view";
import { fr } from "@/lib/crues/format";
import {
  classes,
  couleur,
  directionTexte,
  fleches,
  beaufortCourt,
  beaufortTexte,
  rafaleDuPoint,
  rafaleMax,
  ventDuPoint,
  rafalesParJour,
  resume,
  texteClair,
  valeur,
  JOURS,
  SANS_VALEUR,
  URL_COMMUNES,
  type CarteMeteo,
  type Choix,
  type CommuneMeteo,
  type Mesure,
} from "@/lib/crues/meteo-carte";
import { json, lireCarte } from "@/lib/crues/meteo-lecture";
import { derniereMesure, pluieAncienne } from "@/lib/crues/pluie-mesuree";
import { useApp } from "@/lib/crues/store";
import { ChoixCarte } from "./choix-carte";
import { clockParis, parisHourIso, whenParis } from "@/lib/crues/time";
import type { PluieMesureePack, PluiePoste } from "@/lib/crues/types";

type Communes = FeatureCollection<Geometry, CommuneMeteo>;

/** Relecture tant que l'onglet est ouvert : le connecteur relit Open-Meteo chaque heure, à HH:05. */
const RELECTURE_MS = 15 * 60_000;

const mm = (v: number | null) => (v == null ? "n.d." : v < 10 ? `${fr(v, 1)} mm` : `${Math.round(v)} mm`);

function nomJour(date: string, k: number, long = false) {
  if (k === 0) return "Aujourd’hui";
  if (k === 1 && long) return "Demain";
  return new Intl.DateTimeFormat("fr-FR", { weekday: long ? "long" : "short", day: "numeric", timeZone: "UTC" })
    .format(new Date(`${date}T12:00:00Z`))
    .replace(".", "");
}

const jourCourt = (date: string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", timeZone: "UTC" })
    .format(new Date(`${date}T12:00:00Z`))
    .replace(".", "");

const heureTexte = (h: string) => `${Number(h.slice(11, 13))} h`;

const kmh = (v: number | null) => (v == null ? "n.d." : `${Math.round(v)} km/h`);
const unite = (m: Mesure) => (m === "vent" ? "km/h" : "mm");
const texte = (v: number | null, m: Mesure) => (m === "vent" ? kmh(v) : mm(v));

/** Flèche du vent (pointe vers le haut = vers le nord), tournée dans le sens où va le vent. */
const svgFleche = (vers: number, taille = 18) =>
  `<svg width="${taille}" height="${taille}" viewBox="0 0 20 20" style="transform:rotate(${vers}deg)" aria-hidden="true">` +
  `<path d="M10 1.5 L15.5 10 L11.6 9.2 L11.6 18.5 L8.4 18.5 L8.4 9.2 L4.5 10 Z" fill="#0d1b2a" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>`;

/**
 * Part des communes dans chaque tranche de couleur, de la moins à la plus
 * arrosée : la case d'un jour dit d'un coup d'œil à quoi s'attendre.
 */
function Repartition({
  r,
  choix,
  mesure,
}: {
  r: { parTranche: number[]; sansValeur: number };
  choix: Choix;
  mesure: Mesure;
}) {
  const total = r.parTranche.reduce((a, x) => a + x, 0) + r.sansValeur;
  const t = classes(choix, mesure);
  const parts = [
    ...r.parTranche.map((n, i) => ({
      n,
      hex: t[i].hex,
      label: t[i].label,
      dit: t[i].force ? `en force ${t[i].force}` : `à ${t[i].label} ${unite(mesure)}`,
    })),
    { n: r.sansValeur, hex: SANS_VALEUR, label: "non lue", dit: "sans valeur" },
  ].filter((x) => x.n > 0);
  const texte = parts.map((x) => `${x.n} commune${x.n > 1 ? "s" : ""} ${x.dit}`).join(", ");
  return (
    <span className="mt-1 flex h-2.5 w-full min-w-24 overflow-hidden rounded-full ring-1 ring-black/15" role="img" aria-label={texte} title={texte}>
      {parts.map((x) => (
        <span key={x.label} style={{ width: `${(100 * x.n) / total}%`, background: x.hex }} />
      ))}
    </span>
  );
}

/** Forces de Beaufort : couleur, force, nom courant, vitesses du vent moyen (km/h). */
function ListeBeaufort({ choix }: { choix: Choix }) {
  return (
    <ul className="mt-1 space-y-0.5 text-xs leading-tight text-fg">
      {classes(choix, "vent").map((c) => (
        <li key={c.label} className="flex items-start gap-1.5">
          <span className="mt-px inline-block size-3 shrink-0 rounded-[3px] border border-black/15" style={{ background: c.hex }} />
          <span className="w-8 shrink-0 font-semibold tabular-nums">{c.force}</span>
          <span className="min-w-0 flex-1">{c.nom}</span>
          <span className="shrink-0 text-right tabular-nums text-muted">{c.label}</span>
        </li>
      ))}
      <li className="flex items-center gap-1.5 text-muted">
        <span className="inline-block size-3 shrink-0 rounded-[3px] border border-black/15" style={{ background: SANS_VALEUR }} />
        non lu
      </li>
    </ul>
  );
}

function Legende({ choix, mesure }: { choix: Choix; mesure: Mesure }) {
  if (mesure === "vent") {
    return (
      <div>
        <div className="text-xs text-muted">
          Vent moyen le plus fort du jour, échelle de Beaufort : force, nom, km/h
        </div>
        {/* Téléphone : une règle des forces, le détail des noms et vitesses replié. */}
        <div className="mt-1 md:hidden">
          <div className="flex overflow-hidden rounded-md ring-1 ring-black/15">
            {classes(choix, "vent").map((c, i) => (
              <span
                key={c.label}
                className="flex-1 py-0.5 text-center text-[11px] font-semibold tabular-nums"
                style={{ background: c.hex, color: i >= 5 ? "#fff" : undefined }}
              >
                {i === 0 ? "≤ 3" : c.force}
              </span>
            ))}
          </div>
          <div className="relative mt-0.5 h-3.5 text-[10px] tabular-nums text-muted" aria-hidden="true">
            {classes(choix, "vent")
              .slice(0, -1)
              .map((c, i, t) => (
                <span key={c.label} className="absolute -translate-x-1/2" style={{ left: `${(100 * (i + 1)) / (t.length + 1)}%` }}>
                  {c.max}
                </span>
              ))}
          </div>
          <details className="text-xs">
            <summary className="cursor-pointer text-fg">Noms des forces et vitesses (km/h)</summary>
            <ListeBeaufort choix={choix} />
          </details>
        </div>
        <div className="hidden md:block">
          <ListeBeaufort choix={choix} />
        </div>
        <p className="mt-1 flex items-center gap-1 text-xs text-fg">
          <span className="inline-flex size-4 items-center justify-center" dangerouslySetInnerHTML={{ __html: svgFleche(90, 14) }} />
          sens du vent à cette heure (ici, vent d’ouest)
        </p>
        <p className="mt-0.5 text-xs text-muted">
          <span className="hidden md:inline">
            Les rafales, plus fortes que le vent moyen, sont données en km/h dans les cases et la bulle.{" "}
          </span>
          Pas une vigilance : pour le vent, celle de Météo-France fait foi.
        </p>
      </div>
    );
  }
  return (
    <div>
      <div className="text-xs text-muted">
        {choix === "4j" ? "Échelle du cumul sur 4 jours (celle d’Eau 22), en mm" : "Échelle d’une journée, en mm"}
      </div>
      <ul className="mt-1 flex flex-wrap gap-x-2.5 gap-y-1 text-xs text-fg">
        {classes(choix, mesure).map((c) => (
          <li key={c.label} className="flex items-center gap-1">
            <span className="inline-block size-3 rounded-[3px] border border-black/15" style={{ background: c.hex }} />
            {c.label}
          </li>
        ))}
        <li className="flex items-center gap-1 text-muted">
          <span className="inline-block size-3 rounded-[3px] border border-black/15" style={{ background: SANS_VALEUR }} />
          non lue
        </li>
      </ul>
    </div>
  );
}

/** Pluviomètres de Météo-France de tout le département (même lecture que l'ancien onglet). */
function PluieTombee({ pack }: { pack: PluieMesureePack | null }) {
  const postes = useMemo(() => {
    const vus = new Map<string, PluiePoste>();
    for (const l of Object.values(pack?.secteurs ?? {})) for (const p of l) if (!vus.has(p.nom)) vus.set(p.nom, p);
    return [...vus.values()].sort((a, b) => (b.h24?.mm ?? -1) - (a.h24?.mm ?? -1));
  }, [pack]);
  const at = derniereMesure(postes);
  return (
    <details className="group rounded-lg border border-border bg-surface px-3 py-2">
      <summary className="cursor-pointer text-sm font-medium text-fg">Pluie réellement tombée</summary>
      {!at ? (
        <p className="mt-1 text-xs text-muted">
          {pack ? "Mesures non reçues pour l’instant. Cela ne veut pas dire qu’il n’a pas plu." : "Lecture des mesures…"}
        </p>
      ) : (
        <>
          <p className="mt-1 text-xs text-muted">
            Pluviomètres de Météo-France, jusqu’à {whenParis(new Date(at))}, en millimètres.
          </p>
          <table className="mt-1 w-full text-xs">
            <thead>
              <tr className="text-muted">
                <th className="py-1 text-left font-normal">Lieu</th>
                <th className="w-10 py-1 text-right font-normal">1 h</th>
                <th className="w-10 py-1 text-right font-normal">6 h</th>
                <th className="w-12 py-1 text-right font-normal">24 h</th>
              </tr>
            </thead>
            <tbody>
              {postes.map((p) => (
                <tr key={p.nom} className="border-t border-border/60">
                  <th scope="row" className="py-1 text-left align-top font-normal text-fg">
                    {p.nom}
                    {p.at && (p.at !== at || pluieAncienne(p)) && (
                      <span className="block text-muted">
                        jusqu’à {whenParis(new Date(p.at))}
                        {pluieAncienne(p) ? ", ancienne" : ""}
                      </span>
                    )}
                  </th>
                  {p.at ? (
                    <>
                      <td className="py-1 text-right align-top tabular-nums">{p.h1 == null ? "–" : fr(p.h1, 1)}</td>
                      <td className="py-1 text-right align-top tabular-nums">
                        {p.h6 ? `${p.h6.minimum ? "≥ " : ""}${fr(p.h6.mm, 1)}` : "–"}
                      </td>
                      <td className="py-1 text-right align-top tabular-nums">
                        {p.h24 ? `${p.h24.minimum ? "≥ " : ""}${fr(p.h24.mm, 1)}` : "–"}
                      </td>
                    </>
                  ) : (
                    <td colSpan={3} className="py-1 text-right text-muted">
                      aucune mesure
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-xs text-muted">« ≥ » : une heure manque, le cumul est un minimum.</p>
        </>
      )}
    </details>
  );
}

function FicheCommune({
  commune,
  carte,
  choix,
  mesure,
  fermer,
}: {
  commune: CommuneMeteo;
  carte: CarteMeteo;
  choix: Choix;
  mesure: Mesure;
  fermer: () => void;
}) {
  const n = carte.pointDe[commune.c];
  const pluie = carte.pluie[n] ?? [];
  const maintenant = parisHourIso();
  const barres = carte.heures.map((h, i) => ({
    t: `${jourCourt(h.slice(0, 10))}, ${heureTexte(h)}`,
    y: pluie[i] ?? 0,
    tick: h.endsWith("T00:00") ? jourCourt(h.slice(0, 10)) : undefined,
    // Heures passées d'aujourd'hui : estimations, en plus pâle.
    color: h < maintenant ? "#9bbbe0" : undefined,
  }));
  const trous = pluie.filter((v) => v == null).length;
  // Point dont le vent n'a pas encore été lu : rien plutôt qu'un vent nul.
  const v0 = carte.vent?.[n];
  const v = v0 && v0.vent.some((x) => x != null) ? v0 : undefined;
  const rafales = rafalesParJour(carte, commune.c);
  const vent = v
    ? carte.heures
        .map((h, i) => ({
          t: `${jourCourt(h.slice(0, 10))}, ${heureTexte(h)}${v.direction[i] != null ? `, vent ${directionTexte(v.direction[i])}` : ""}`,
          y: v.vent[i] ?? 0,
          hi: v.rafales[i] ?? undefined,
          tick: h.endsWith("T00:00") ? jourCourt(h.slice(0, 10)) : undefined,
        }))
    : [];
  const ventMax = Math.max(20, ...vent.map((x) => x.hi ?? x.y));
  const ventTrous = v ? v.vent.filter((x) => x == null).length : 0;
  const rafaleChoisie = mesure === "vent" && choix !== "4j" ? rafaleDuPoint(carte, n, choix) : null;
  const ventChoisi = mesure === "vent" && choix !== "4j" ? ventDuPoint(carte, n, choix) : null;
  const pluieBloc = (
    <>
      <h3 className="mt-3 text-xs font-medium text-muted">Pluie prévue, heure par heure (mm)</h3>
      <BarChart
        height={96}
        data={barres}
        format={(y) => `${fr(y, 1)} mm`}
        label={`Pluie prévue heure par heure à ${commune.n}, sur 4 jours`}
      />
      <p className="text-xs text-muted">
        En pâle : heures déjà passées.
        {trous ? ` ${trous} heure(s) non lue(s) : comptées comme inconnues, pas comme sèches.` : ""}
      </p>
    </>
  );
  const ventBloc = (
    <>
      <h3 className="mt-3 text-xs font-medium text-muted">Vent prévu (km/h) : vent moyen (trait) et rafales (aire)</h3>
      {v ? (
        <>
          <LineChart
            height={120}
            data={vent}
            yMax={Math.ceil(ventMax / 20) * 20}
            format={(y) => `${Math.round(y)}`}
            color="#17324d"
            bandFill="rgb(31 106 165 / 0.18)"
            label={`Vent prévu à ${commune.n}, sur 4 jours`}
          />
          {ventTrous > 0 && (
            <p className="text-xs text-warn">{ventTrous} heure(s) sans vent lu, tracées à zéro : valeur inconnue, pas un calme.</p>
          )}
          <ul className="mt-1 space-y-0.5 text-xs text-fg">
            {rafales?.map((r, k) =>
              r ? (
                <li key={carte.jours[k]}>
                  <span className="text-muted">{nomJour(carte.jours[k], k, true)} :</span> rafales jusqu’à{" "}
                  <strong className="tabular-nums">{r.kmh} km/h</strong> vers {heureTexte(r.heure)}
                  {directionTexte(r.dir) ? `, vent ${directionTexte(r.dir)}` : ""}
                </li>
              ) : (
                <li key={carte.jours[k]} className="text-muted">
                  {nomJour(carte.jours[k], k, true)} : vent non lu
                </li>
              ),
            )}
          </ul>
        </>
      ) : (
        <p className="text-xs text-muted">
          {carte.source === "meteo-france-secours"
            ? "Vent non disponible : le secours Météo-France ne donne que la pluie."
            : "Vent non lu pour l’instant."}
        </p>
      )}
    </>
  );
  return (
    <section
      aria-label={`Prévision à ${commune.n}`}
      className="pointer-events-auto flex max-h-full flex-col overflow-hidden rounded-t-xl border border-border bg-surface shadow-lg md:rounded-xl"
    >
      <header className="flex items-start justify-between gap-2 border-b border-border px-4 py-2.5">
        <div>
          <h2 className="text-base font-semibold text-fg">{commune.n}</h2>
          {mesure === "vent" && choix !== "4j" ? (
            <p className="text-xs text-muted">
              {nomJour(carte.jours[choix], choix, true)} :{" "}
              {ventChoisi ? (
                <>
                  vent moyen jusqu’à <strong className="text-fg">{beaufortTexte(ventChoisi.kmh)}</strong>,{" "}
                  {kmh(ventChoisi.kmh)} vers {heureTexte(ventChoisi.heure)}
                  {directionTexte(ventChoisi.dir) ? `, vent ${directionTexte(ventChoisi.dir)}` : ""}
                  {rafaleChoisie ? (
                    <>
                      {" "}; rafales jusqu’à <strong className="text-fg">{kmh(rafaleChoisie.kmh)}</strong> vers{" "}
                      {heureTexte(rafaleChoisie.heure)}
                    </>
                  ) : null}
                </>
              ) : (
                "vent non lu"
              )}
            </p>
          ) : (
            <p className="text-xs text-muted">
              {choix === "4j" ? "Sur 4 jours" : nomJour(carte.jours[choix], choix, true)} :{" "}
              <strong className="text-fg">{mm(valeur(carte, commune.c, choix))}</strong> de pluie prévue
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={fermer}
          className="-mr-1 rounded-md px-2 py-0.5 text-lg leading-none text-muted hover:bg-surface-2 hover:text-fg"
          aria-label="Fermer"
        >
          ×
        </button>
      </header>
      <div className="overflow-auto px-4 pb-3 pt-2">
        <ul className="flex flex-wrap gap-1.5 text-xs">
          {carte.jours.map((j, k) => {
            const x = valeur(carte, commune.c, k, mesure);
            return (
              <li
                key={j}
                className="rounded-full border border-black/10 px-2 py-0.5 tabular-nums"
                style={{ background: couleur(x, k, mesure), color: texteClair(x, k, mesure) ? "#fff" : undefined }}
              >
                {jourCourt(j)} · {mesure === "vent" ? (beaufortCourt(x) ?? "n.d.") : texte(x, mesure)}
              </li>
            );
          })}
          {mesure === "pluie" && (
            <li className="rounded-full border border-border px-2 py-0.5 font-medium tabular-nums text-fg">
              4 jours · {mm(valeur(carte, commune.c, "4j"))}
            </li>
          )}
        </ul>
        {mesure === "vent" && ventBloc}
        {pluieBloc}
        {mesure === "pluie" && ventBloc}
      </div>
    </section>
  );
}

export function MeteoCarteView() {
  const pluieMesuree = useApp((s) => s.pluieMesuree);
  const [communes, setCommunes] = useState<Communes | null>(null);
  const [carte, setCarte] = useState<CarteMeteo | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [choixVoulu, setChoix] = useState<Choix>(0);
  // La carte s'ouvre toujours sur la pluie ; le vent est un complément.
  const mesure: Mesure = useApp((s) => (s.carteCommunes === "vent" ? "vent" : "pluie"));
  const [sel, setSel] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const couche = useRef<import("leaflet").GeoJSON | null>(null);
  const coucheFleches = useRef<import("leaflet").LayerGroup | null>(null);
  const leaflet = useRef<typeof import("leaflet") | null>(null);
  const cadrage = useRef<(() => void) | null>(null);
  const choix: Choix = mesure === "vent" && choixVoulu === "4j" ? 0 : choixVoulu;
  const etat = useRef({ carte, choix, sel, mesure });
  etat.current = { carte, choix, sel, mesure };

  const liste = useMemo(() => communes?.features.map((f) => f.properties) ?? [], [communes]);
  const parCode = useMemo(() => new Map(liste.map((c) => [c.c, c])), [liste]);

  // Contours des communes, puis pluie et vent, relus toutes les 15 min.
  useEffect(() => {
    let fini = false;
    let minuterie: ReturnType<typeof setInterval> | undefined;
    void (async () => {
      let geo: Communes;
      try {
        geo = await json<Communes>(URL_COMMUNES);
      } catch (e) {
        if (!fini) setErreur(`Contours des communes non lus : ${e instanceof Error ? e.message : e}`);
        return;
      }
      if (fini) return;
      setCommunes(geo);
      const liste = geo.features.map((f) => f.properties);
      const relire = async () => {
        if (document.hidden) return;
        try {
          const c = await lireCarte(liste);
          if (!fini) {
            setCarte(c);
            setErreur(null);
          }
        } catch (e) {
          // Une carte déjà affichée reste, avec son heure ; l'échec est dit.
          if (!fini) setErreur(e instanceof Error ? e.message : String(e));
        }
      };
      await relire();
      minuterie = setInterval(relire, RELECTURE_MS);
    })();
    return () => {
      fini = true;
      clearInterval(minuterie);
    };
  }, []);

  // Carte Leaflet, fond IGN comme l'onglet Carte.
  useEffect(() => {
    if (!communes) return;
    let annule = false;
    void (async () => {
      const L = (await import("leaflet")).default;
      if (annule || !host.current || mapRef.current) return;
      const map = L.map(host.current, { zoomControl: false, zoomSnap: 0.25 });
      L.control.zoom({ position: "bottomright", zoomInTitle: "Zoomer", zoomOutTitle: "Dézoomer" }).addTo(map);
      L.tileLayer(BASEMAP.url, BASEMAP.options).addTo(map);
      const g = L.geoJSON(communes, {
        style: () => ({ weight: 0.6, color: "#5d6b78", fillOpacity: 0.85, fillColor: SANS_VALEUR }),
        onEachFeature: (f, layer) => {
          const c = f.properties as CommuneMeteo;
          layer.on("click", () => setSel(c.c));
          layer.bindTooltip(() => {
            const { carte, choix, mesure } = etat.current;
            if (!carte) return `<strong>${c.n}</strong><br>lecture…`;
            if (mesure === "vent" && choix !== "4j") {
              const m = ventDuPoint(carte, carte.pointDe[c.c], choix);
              const r = rafaleDuPoint(carte, carte.pointDe[c.c], choix);
              const d = m ? directionTexte(m.dir) : null;
              if (!m) return `<strong>${c.n}</strong><br>vent non lu`;
              return (
                `<strong>${c.n}</strong><br>vent moyen ${beaufortTexte(m.kmh)}, ${kmh(m.kmh)} vers ${heureTexte(m.heure)}${d ? `, vent ${d}` : ""}` +
                (r ? `<br>rafales jusqu’à ${kmh(r.kmh)}` : "")
              );
            }
            return `<strong>${c.n}</strong><br>${mm(valeur(carte, c.c, choix))}`;
          }, { sticky: true, direction: "top", offset: [0, -6] });
        },
      }).addTo(map);
      // Flèches au-dessus des communes, sans prendre les clics.
      coucheFleches.current = L.layerGroup().addTo(map);
      leaflet.current = L;
      const cadrer = () => map.fitBounds(g.getBounds(), { padding: [12, 12] });
      map.invalidateSize();
      cadrer();
      // Tant que personne n'a touché la carte, elle reste cadrée sur le département.
      const touchee = () => (cadrage.current = null);
      host.current.addEventListener("pointerdown", touchee, { once: true });
      host.current.addEventListener("wheel", touchee, { once: true });
      cadrage.current = cadrer;
      couche.current = g;
      mapRef.current = map;
      map.on("zoomend", () => peindre());
      peindre();
    })();
    return () => {
      annule = true;
      mapRef.current?.remove();
      mapRef.current = null;
      couche.current = null;
      coucheFleches.current = null;
    };
  }, [communes]);

  function peindre() {
    const g = couche.current;
    if (!g) return;
    const { carte, choix, sel, mesure } = etat.current;
    g.setStyle((f) => {
      const c = f?.properties as CommuneMeteo;
      const choisie = c.c === sel;
      return {
        fillColor: carte ? couleur(valeur(carte, c.c, choix, mesure), choix, mesure) : SANS_VALEUR,
        weight: choisie ? 3 : 0.6,
        color: choisie ? "#0d1b2a" : "#5d6b78",
      };
    });
    if (sel) {
      g.eachLayer((l) => {
        if (((l as import("leaflet").Polygon).feature?.properties as CommuneMeteo | undefined)?.c === sel) {
          (l as import("leaflet").Path).bringToFront();
        }
      });
    }
    const fl = coucheFleches.current;
    const L = leaflet.current;
    if (fl && L) {
      fl.clearLayers();
      if (carte && mesure === "vent" && choix !== "4j") {
        // Flèches plus petites quand la carte est vue de loin (téléphone) : elles ne cachent pas les couleurs.
        const z = mapRef.current?.getZoom() ?? 9;
        const t = z >= 9.5 ? 18 : z >= 8.75 ? 14 : 10;
        for (const f of fleches(carte, choix)) {
          L.marker(f.p, {
            interactive: false,
            keyboard: false,
            icon: L.divIcon({ className: "", html: svgFleche(f.vers, t), iconSize: [t, t], iconAnchor: [t / 2, t / 2] }),
          }).addTo(fl);
        }
      }
    }
  }
  useEffect(peindre, [carte, choix, sel, mesure]);

  // La carte change de taille quand la fiche s'ouvre sur téléphone : Leaflet doit le savoir.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      mapRef.current?.invalidateSize();
      cadrage.current?.();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [communes]);

  function choisirCommune(nom: string) {
    setRecherche(nom);
    const c = liste.find((x) => x.n.toLocaleLowerCase("fr") === nom.trim().toLocaleLowerCase("fr"));
    if (!c) return;
    setSel(c.c);
    cadrage.current = null;
    couche.current?.eachLayer((l) => {
      if (((l as import("leaflet").Polygon).feature?.properties as CommuneMeteo | undefined)?.c === c.c) {
        mapRef.current?.fitBounds((l as import("leaflet").Polygon).getBounds(), { maxZoom: 10, padding: [40, 40] });
      }
    });
  }

  const choisie = sel ? parCode.get(sel) : undefined;
  const options: Choix[] = [...Array.from({ length: JOURS }, (_, k) => k), ...(mesure === "pluie" ? ["4j" as const] : [])];
  const ventIndisponible = mesure === "vent" && carte && !carte.vent;

  return (
    <div className="absolute inset-0 flex flex-col md:flex-row">
      <aside className="shrink-0 border-b border-border bg-surface md:w-80 md:overflow-auto md:border-b-0 md:border-r">
        <div className="px-3 pt-2 md:px-4 md:pt-4">
          <h2 className="hidden text-base font-semibold text-fg md:block">
            {mesure === "vent" ? "Vent prévu par commune" : "Pluie prévue par commune"}
          </h2>
          <ChoixCarte />
          <div
            role="radiogroup"
            aria-label={mesure === "vent" ? "Jour de vent affiché" : "Jour de pluie affiché"}
            className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-2 md:mx-0 md:mt-2 md:flex-col md:gap-1 md:overflow-visible md:px-0"
          >
            {options.map((o) => {
              const r = carte && liste.length ? resume(carte, liste, o, mesure) : null;
              const raf = carte && liste.length && mesure === "vent" && o !== "4j" ? rafaleMax(carte, liste, o) : null;
              const actif = o === choix;
              return (
                <button
                  key={String(o)}
                  type="button"
                  role="radio"
                  aria-checked={actif}
                  onClick={() => setChoix(o)}
                  className={`shrink-0 rounded-lg border px-3 py-1.5 text-left text-sm ${
                    actif ? "border-navy bg-navy text-white" : "border-border bg-surface text-fg hover:bg-surface-2"
                  }`}
                >
                  <span className="flex items-baseline justify-between gap-3 max-md:flex-col max-md:gap-0">
                    <span className="whitespace-nowrap font-medium">
                      {o === "4j" ? "Cumul 4 jours" : carte ? nomJour(carte.jours[o], o) : o === 0 ? "Aujourd’hui" : `J+${o}`}
                    </span>
                    <span className={`whitespace-nowrap text-xs tabular-nums ${actif ? "text-white/85" : "text-muted"}`}>
                      {r
                        ? mesure === "vent"
                          ? `jusqu’à ${beaufortCourt(r.max?.v ?? null) ?? "n.d."}`
                          : `moy. ${mm(r.moyenne)}`
                        : carte
                          ? "n.d."
                          : "…"}
                    </span>
                  </span>
                  {r?.max && (
                    <span className={`hidden truncate text-xs md:block ${actif ? "text-white/85" : "text-muted"}`}>
                      {mesure === "vent"
                        ? raf
                          ? `rafales jusqu’à ${kmh(raf.v)} à ${raf.n}`
                          : `vent le plus fort à ${r.max.n}`
                        : `jusqu’à ${mm(r.max.v)} à ${r.max.n}`}
                    </span>
                  )}
                  {r && <Repartition r={r} choix={o} mesure={mesure} />}
                </button>
              );
            })}
          </div>
        </div>
        {/* Téléphone : la légende reste visible sous les cases, elle change avec le choix. */}
        <div className="px-3 pb-2 md:hidden">
          <Legende choix={choix} mesure={mesure} />
        </div>
        <div className="hidden space-y-3 px-4 pb-4 md:block">
          <Legende choix={choix} mesure={mesure} />
          <Explications carte={carte} erreur={erreur} mesure={mesure} />
          <PluieTombee pack={pluieMesuree} />
        </div>
      </aside>

      <div className="relative min-h-0 flex-1">
        <div ref={host} className="absolute inset-0 z-0 bg-surface-2" aria-label={mesure === "vent" ? "Carte du vent prévu par commune, échelle de Beaufort" : "Carte de la pluie prévue par commune"} />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] flex gap-2 p-2 md:p-3">
          <label className="pointer-events-auto">
            <span className="sr-only">Commune</span>
            <input
              list="communes-meteo"
              value={recherche}
              onChange={(e) => choisirCommune(e.target.value)}
              placeholder="Commune"
              className="w-44 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-fg shadow-sm md:w-56"
            />
          </label>
          <datalist id="communes-meteo">
            {liste.map((c) => (
              <option key={c.c} value={c.n} />
            ))}
          </datalist>
        </div>
        {!carte && (
          <div className="pointer-events-none absolute inset-0 z-[400] flex items-center justify-center p-6">
            <p className="rounded-lg bg-surface/95 px-4 py-2 text-center text-sm text-muted shadow">
              {erreur ? `Pluie prévue non lue. ${erreur}` : "Lecture de la pluie prévue…"}
            </p>
          </div>
        )}
        {ventIndisponible && (
          <div className="pointer-events-none absolute left-0 top-12 z-[500] p-2 md:top-14 md:px-3">
            <p className="max-w-xs rounded-lg border border-dashed border-warn bg-surface/95 px-3 py-1.5 text-left text-sm text-fg shadow">
              <strong className="text-warn">Carte du vent indisponible.</strong>{" "}
              {carte?.source === "meteo-france-secours"
                ? "Open-Meteo ne répond pas, et le secours Météo-France ne donne que la pluie."
                : "Le vent n’a pas été lu pour l’instant."}
            </p>
          </div>
        )}
        {choisie && carte && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[600] flex max-h-[62%] md:inset-x-auto md:bottom-auto md:right-3 md:top-3 md:max-h-[calc(100%-1.5rem)] md:w-[24rem]">
            <div className="flex w-full flex-col">
              <FicheCommune commune={choisie} carte={carte} choix={choix} mesure={mesure} fermer={() => setSel(null)} />
            </div>
          </div>
        )}
        {/* Téléphone : légende et source sous la carte, repliées. */}
        <details className="absolute bottom-2 left-2 z-[500] max-w-[calc(100%-4.5rem)] rounded-lg border border-border bg-surface/95 px-2.5 py-1.5 shadow-sm md:hidden">
          <summary className="cursor-pointer text-xs font-medium text-fg">Sources et pluie tombée</summary>
          <div className="mt-1 max-h-[45vh] space-y-2 overflow-auto">
            <Explications carte={carte} erreur={erreur} mesure={mesure} />
            <PluieTombee pack={pluieMesuree} />
          </div>
        </details>
      </div>
    </div>
  );
}

function Explications({ carte, erreur, mesure }: { carte: CarteMeteo | null; erreur: string | null; mesure: Mesure }) {
  if (!carte) return null;
  const heure = (iso: string) => `${Number(parisHourIso(new Date(iso)).slice(11, 13))} h`;
  return (
    <div className="space-y-1.5 text-xs leading-snug text-muted">
      {carte.secours ? (
        <p className="rounded-[8px] border border-dashed border-warn px-2 py-1.5 text-fg">
          <strong className="text-warn">Secours : pluie prévue de Météo-France, lue en direct.</strong>{" "}
          {carte.secours.pourquoi}. Calcul AROME de {heure(carte.secours.arome)} puis ARPEGE de{" "}
          {heure(carte.secours.arpege)} (heure de Paris), « Données PNT » de data.gouv.fr. Pluie seule : pas de vent.
        </p>
      ) : (
        <p>
          Source : Météo-France, via Open-Meteo (CC BY 4.0), lue à {clockParis(new Date(carte.luLe))}.
        </p>
      )}
      {erreur && carte && <p className="text-warn">Dernière relecture en échec : {erreur}.</p>}
      <p>
        Commune grise : valeur non lue, pas une absence {mesure === "vent" ? "de vent" : "de pluie"}. <a className="underline" href="/notice#meteo">Détails dans la notice</a>.
      </p>
    </div>
  );
}
