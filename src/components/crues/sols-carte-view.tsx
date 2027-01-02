/**
 * Onglet Sols : carte des communes coloriée par l'humidité du sol (indice SWI
 * de Météo-France, lu par le connecteur Crues 22), comme la carte Météo. Un
 * clic sur une commune ouvre l'évolution du sol sur 30 jours, la pluie tombée
 * et la pluie prévue sur 4 jours. Données et règles : src/lib/crues/sols-carte.ts.
 */
import { ChoixCarte } from "./choix-carte";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FeatureCollection, Geometry } from "geojson";
import { BarChart, LineChart } from "./charts";
import { BASEMAP } from "./map-view";
import { fr } from "@/lib/crues/format";
import { valeur, URL_COMMUNES, type CarteMeteo, type CommuneMeteo } from "@/lib/crues/meteo-carte";
import { json, lireCarte } from "@/lib/crues/meteo-lecture";
import {
  CLASSES,
  JOURS_REPERE,
  PLUIE_FORTE_MM,
  RETARD_JOURS,
  SANS_VALEUR,
  URL_SOLS,
  URL_SOLS_COMPARAISONS,
  autreCarre,
  choixParDefaut,
  couleur,
  dernier,
  indiceTexte,
  mot,
  rangTexte,
  reperes,
  resume,
  retardJours,
  swi,
  verifierSols,
  type Repere,
  type SolsCommunes,
  type SolsComparaisons,
} from "@/lib/crues/sols-carte";
import { parisHourIso } from "@/lib/crues/time";

type Communes = FeatureCollection<Geometry, CommuneMeteo>;

/** Relecture tant que l'onglet est ouvert : pluie prévue relue chaque heure, sols une fois par jour. */
const RELECTURE_MS = 15 * 60_000;
const CONTOUR_REPERE = "#d1342f";

const jourTexte = (date: string, long = false) =>
  new Intl.DateTimeFormat("fr-FR", {
    weekday: long ? "long" : "short",
    day: "numeric",
    month: long ? "long" : "short",
    timeZone: "UTC",
  })
    .format(new Date(`${date}T12:00:00Z`))
    .replace(/\./g, "");

const jourCourt = (date: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(`${date}T12:00:00Z`))
    .replace(".", "");

function nomJourPrevu(date: string, k: number) {
  if (k === 0) return "aujourd’hui";
  if (k === 1) return "demain";
  if (k === 2) return "après-demain";
  return jourTexte(date, true);
}

const mm = (v: number | null) => (v == null ? "n.d." : v < 10 ? `${fr(v, 1)} mm` : `${Math.round(v)} mm`);

function Repartition({ r }: { r: { parTranche: number[]; sansValeur: number } }) {
  const total = r.parTranche.reduce((a, x) => a + x, 0) + r.sansValeur;
  const parts = [
    ...r.parTranche.map((n, i) => ({ n, hex: CLASSES[i].hex, label: CLASSES[i].mot })),
    { n: r.sansValeur, hex: SANS_VALEUR, label: "non lu" },
  ].filter((x) => x.n > 0);
  const texte = parts.map((x) => `${x.n} commune${x.n > 1 ? "s" : ""} ${x.label === "non lu" ? "sans valeur" : `au sol ${x.label}`}`).join(", ");
  return (
    <span className="mt-1 flex h-2.5 w-full min-w-24 overflow-hidden rounded-full ring-1 ring-black/15" role="img" aria-label={texte} title={texte}>
      {parts.map((x) => (
        <span key={x.label} style={{ width: `${(100 * x.n) / total}%`, background: x.hex }} />
      ))}
    </span>
  );
}

function Legende() {
  return (
    <div>
      <div className="text-xs text-muted">Indice d’humidité du sol (1 = sol plein)</div>
      <ul className="mt-1 flex flex-wrap gap-x-2.5 gap-y-1 text-xs text-fg">
        {CLASSES.map((c) => (
          <li key={c.label} className="flex items-center gap-1">
            <span className="inline-block size-3 rounded-[3px] border border-black/15" style={{ background: c.hex }} />
            {c.mot} <span className="text-muted">({c.label})</span>
          </li>
        ))}
        <li className="flex items-center gap-1 text-muted">
          <span className="inline-block size-3 rounded-[3px] border border-black/15" style={{ background: SANS_VALEUR }} />
          non lu
        </li>
        <li className="flex items-center gap-1">
          <span className="inline-block size-3 rounded-[3px] border-2 bg-transparent" style={{ borderColor: CONTOUR_REPERE }} />
          forte pluie prévue sur sol plein
        </li>
      </ul>
    </div>
  );
}

function Reperes({ liste, carte, erreurPluie }: { liste: Repere[] | null; carte: CarteMeteo | null; erreurPluie: string | null }) {
  return (
    <div className="rounded-lg border px-3 py-2" style={{ borderColor: liste?.length ? CONTOUR_REPERE : undefined }}>
      <h3 className="text-sm font-medium text-fg">Forte pluie prévue sur sol plein</h3>
      {!carte ? (
        <p className="mt-0.5 text-xs text-muted">
          {erreurPluie ? `Pluie prévue non lue : repère non calculé (${erreurPluie}).` : "Lecture de la pluie prévue…"}
        </p>
      ) : !liste?.length ? (
        <p className="mt-0.5 text-xs text-muted">
          Aucune commune d’ici après-demain. Ce n’est pas une absence de risque.
        </p>
      ) : (
        <>
          <p className="mt-0.5 text-xs text-fg">
            <strong>{liste.length} commune{liste.length > 1 ? "s" : ""}</strong> d’ici après-demain. Repère de lecture, pas une vigilance.
          </p>
          <ul className="mt-1 max-h-32 overflow-auto text-xs text-fg">
            {liste.slice(0, 40).map((r) => (
              <li key={r.c}>
                {r.n} : {mm(r.mm)} {nomJourPrevu(r.jour, r.k)}
              </li>
            ))}
            {liste.length > 40 && <li className="text-muted">et {liste.length - 40} autres</li>}
          </ul>
        </>
      )}
    </div>
  );
}

/** « Sols face à la saison » (Eau 22) d'une commune : autre question que l'indice du jour. */
function FaceSaison({ code, sols, comp }: { code: string; sols: SolsCommunes; comp: SolsComparaisons | null }) {
  const f = comp?.face_a_la_saison;
  const x = f?.communes?.[code];
  return (
    <div className="mt-3 rounded-md border border-border px-2.5 py-1.5 text-xs">
      <h3 className="font-medium text-fg">
        Sols face à la saison{f?.donnees_au ? <span className="font-normal text-muted"> · 30 jours au {jourCourt(f.donnees_au)}, Eau 22</span> : null}
      </h3>
      {!comp ? (
        <p className="text-muted">Lecture…</p>
      ) : !x ? (
        <p className="text-muted">Non lu{f?.erreur ? ` (${f.erreur})` : ""}.</p>
      ) : (
        <>
          <p className="text-fg">
            Indice moyen <strong className="tabular-nums">{indiceTexte(x.valeur)}</strong>, pour{" "}
            <span className="tabular-nums">{indiceTexte(x.normale)}</span> d’habitude à cette saison :{" "}
            <strong>{rangTexte(x.rang)}</strong>.
          </p>
          <p className="text-muted">
            {f?.provisoire_apres ? ` Valeurs provisoires après le ${jourCourt(f.provisoire_apres)}.` : ""}
            {autreCarre(sols, code, x) ? " Eau 22 retient un carré voisin pour cette commune : sa moyenne diffère un peu de la courbe ci-dessus." : ""}
          </p>
        </>
      )}
    </div>
  );
}

/** « Sols face aux hivers » (Ruissellement 22, Saint-Brieuc seul), sur une ligne à part. */
function FaceHivers({ comp }: { comp: SolsComparaisons | null }) {
  const h = comp?.face_aux_hivers;
  if (!h) return null;
  return (
    <p>
      <strong className="text-fg">Sols face aux hivers</strong> (Ruissellement 22, Saint-Brieuc) :{" "}
      {h.valeur != null ? (
        <>
          <span className="tabular-nums text-fg">{indiceTexte(h.valeur)}</span>, {h.etat}. Autre échelle, à ne pas comparer à cette carte.
        </>
      ) : (
        `non lu${h.erreur ? ` (${h.erreur})` : ""}.`
      )}
    </p>
  );
}

function FicheCommune({
  commune,
  sols,
  carte,
  repere,
  comp,
  fermer,
}: {
  commune: CommuneMeteo;
  sols: SolsCommunes;
  carte: CarteMeteo | null;
  repere: Repere | undefined;
  comp: SolsComparaisons | null;
  fermer: () => void;
}) {
  const i = sols.communes[commune.c];
  const serie = sols.swi[i] ?? [];
  const pluie = sols.pluie[i] ?? [];
  const d = dernier(sols, commune.c);
  // Une étiquette par semaine, en partant du dernier jour publié.
  const ticks = (j: string, k: number) => ((sols.jours.length - 1 - k) % 7 === 0 && k < sols.jours.length - 3 ? jourCourt(j) : undefined);
  const courbe = sols.jours.map((j, k) => ({ t: jourTexte(j), y: serie[k] ?? 0, tick: ticks(j, k) }));
  const yMax = Math.max(1.2, Math.ceil(Math.max(...serie.map((v) => v ?? 0)) * 10) / 10);
  const trous = serie.filter((v) => v == null).length;
  const barres = sols.jours.map((j, k) => ({ t: jourTexte(j), y: pluie[k] ?? 0, tick: ticks(j, k) }));
  return (
    <section
      aria-label={`Humidité du sol à ${commune.n}`}
      className="pointer-events-auto flex max-h-full flex-col overflow-hidden rounded-t-xl border border-border bg-surface shadow-lg md:rounded-xl"
    >
      <header className="flex items-start justify-between gap-2 border-b border-border px-4 py-2.5">
        <div>
          <h2 className="text-base font-semibold text-fg">{commune.n}</h2>
          <p className="text-xs text-muted">
            {d ? (
              <>
                Sol <strong className="text-fg">{mot(d.v)}</strong> le {jourTexte(sols.jours[d.k], true)} : indice{" "}
                <strong className="tabular-nums text-fg">{indiceTexte(d.v)}</strong>
              </>
            ) : (
              "Humidité du sol non lue pour ce carré."
            )}
          </p>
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
        {repere && (
          <p className="mb-2 rounded-md border px-2 py-1 text-xs text-fg" style={{ borderColor: CONTOUR_REPERE }}>
            <strong>Forte pluie prévue sur sol plein :</strong> {mm(repere.mm)} {nomJourPrevu(repere.jour, repere.k)}.
          </p>
        )}
        <h3 className="text-xs font-medium text-muted">Humidité du sol sur {sols.jours.length} jours (tirets : sol plein)</h3>
        <LineChart
          height={120}
          data={courbe}
          yMax={yMax}
          refs={[{ y: 1, color: "#2a56a3" }]}
          format={(y) => indiceTexte(y)}
          label={`Humidité du sol à ${commune.n} sur ${sols.jours.length} jours`}
        />
        {trous > 0 && <p className="text-xs text-warn">{trous} jour(s) sans valeur, tracés à zéro : valeur inconnue, pas un sol sec.</p>}
        <FaceSaison code={commune.c} sols={sols} comp={comp} />
        <h3 className="mt-3 text-xs font-medium text-muted">Pluie tombée chaque jour (mm, analyse de Météo-France)</h3>
        <BarChart height={80} data={barres} format={(y) => `${fr(y, 1)} mm`} label={`Pluie tombée chaque jour à ${commune.n}`} />
        <h3 className="mt-3 text-xs font-medium text-muted">Pluie prévue (mm)</h3>
        {carte ? (
          <ul className="mt-1 flex flex-wrap gap-1.5 text-xs">
            {carte.jours.map((j, k) => {
              const x = valeur(carte, commune.c, k);
              const forte = x != null && x >= PLUIE_FORTE_MM && k < JOURS_REPERE;
              const marque = forte && repere != null;
              return (
                <li
                  key={j}
                  className="rounded-full border px-2 py-0.5 tabular-nums text-fg"
                  style={{ borderColor: marque ? CONTOUR_REPERE : undefined, fontWeight: forte ? 600 : undefined }}
                >
                  {k === 0 ? "Aujourd’hui" : k === 1 ? "Demain" : jourTexte(j)} · {mm(x)}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-muted">Pluie prévue non lue pour l’instant.</p>
        )}
      </div>
    </section>
  );
}

export function SolsCarteView() {
  const [communes, setCommunes] = useState<Communes | null>(null);
  const [sols, setSols] = useState<SolsCommunes | null>(null);
  const [carte, setCarte] = useState<CarteMeteo | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [erreurPluie, setErreurPluie] = useState<string | null>(null);
  const [comp, setComp] = useState<SolsComparaisons | null>(null);
  const [choix, setChoix] = useState<number | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const host = useRef<HTMLDivElement>(null);
  const cases = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const couche = useRef<import("leaflet").GeoJSON | null>(null);
  const cadrage = useRef<(() => void) | null>(null);

  const liste = useMemo(() => communes?.features.map((f) => f.properties) ?? [], [communes]);
  const parCode = useMemo(() => new Map(liste.map((c) => [c.c, c])), [liste]);
  const options = useMemo(() => (sols ? choixParDefaut(sols) : []), [sols]);
  const k = sols ? (choix != null && choix < sols.jours.length ? choix : sols.jours.length - 1) : 0;
  const lesReperes = useMemo(() => (sols && carte && liste.length ? reperes(sols, carte, liste) : null), [sols, carte, liste]);
  const repereDe = useMemo(() => new Map((lesReperes ?? []).map((r) => [r.c, r])), [lesReperes]);
  const etat = useRef({ sols, k, sel, repereDe });
  etat.current = { sols, k, sel, repereDe };

  // Téléphone : les cases défilent de gauche à droite dans l'ordre du temps ; le dernier jour, à droite, reste en vue.
  useEffect(() => {
    const el = cases.current;
    if (el && sols) el.scrollLeft = el.scrollWidth;
  }, [sols]);

  // Contours des communes, puis sols et pluie prévue, relus toutes les 15 min.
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
      const l = geo.features.map((f) => f.properties);
      const relire = async () => {
        if (document.hidden) return;
        await Promise.all([
          json<SolsCommunes>(URL_SOLS, 60000)
            .then((s) => {
              if (fini) return;
              setSols(verifierSols(s, l));
              setErreur(null);
            })
            .catch((e) => !fini && setErreur(e instanceof Error ? e.message : String(e))),
          json<SolsComparaisons>(URL_SOLS_COMPARAISONS)
            .then((c) => !fini && setComp(c))
            .catch(
              (e) =>
                !fini &&
                setComp((avant) => {
                  const erreur = e instanceof Error ? e.message : String(e);
                  return avant ?? {
                    lu_le: "",
                    face_a_la_saison: { nom: "Sols face à la saison", erreur },
                    face_aux_hivers: { nom: "Sols face aux hivers", erreur },
                  };
                }),
            ),
          lireCarte(l, false)
            .then((c) => {
              if (fini) return;
              setCarte(c);
              setErreurPluie(null);
            })
            .catch((e) => !fini && setErreurPluie(e instanceof Error ? e.message : String(e))),
        ]);
      };
      await relire();
      minuterie = setInterval(relire, RELECTURE_MS);
    })();
    return () => {
      fini = true;
      clearInterval(minuterie);
    };
  }, []);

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
          layer.bindTooltip(
            () => {
              const { sols, k, repereDe } = etat.current;
              const v = sols ? swi(sols, c.c, k) : null;
              const r = repereDe.get(c.c);
              return `<strong>${c.n}</strong><br>${sols ? `${mot(v)} (${indiceTexte(v)})` : "lecture…"}${
                r ? `<br>${mm(r.mm)} prévus ${nomJourPrevu(r.jour, r.k)}` : ""
              }`;
            },
            { sticky: true, direction: "top", offset: [0, -6] },
          );
        },
      }).addTo(map);
      const cadrer = () => map.fitBounds(g.getBounds(), { padding: [12, 12] });
      map.invalidateSize();
      cadrer();
      const touchee = () => (cadrage.current = null);
      host.current.addEventListener("pointerdown", touchee, { once: true });
      host.current.addEventListener("wheel", touchee, { once: true });
      cadrage.current = cadrer;
      couche.current = g;
      mapRef.current = map;
      peindre();
    })();
    return () => {
      annule = true;
      mapRef.current?.remove();
      mapRef.current = null;
      couche.current = null;
    };
  }, [communes]);

  function peindre() {
    const g = couche.current;
    if (!g) return;
    const { sols, k, sel, repereDe } = etat.current;
    g.setStyle((f) => {
      const c = f?.properties as CommuneMeteo;
      const choisie = c.c === sel;
      const marque = repereDe.has(c.c);
      return {
        fillColor: sols ? couleur(swi(sols, c.c, k)) : SANS_VALEUR,
        weight: choisie ? 3 : marque ? 2.5 : 0.6,
        color: choisie ? "#0d1b2a" : marque ? CONTOUR_REPERE : "#5d6b78",
      };
    });
    // Contours rouges, puis la commune choisie, au-dessus des voisines.
    g.eachLayer((l) => {
      const c = ((l as import("leaflet").Polygon).feature?.properties as CommuneMeteo | undefined)?.c;
      if (c && repereDe.has(c)) (l as import("leaflet").Path).bringToFront();
    });
    if (sel) {
      g.eachLayer((l) => {
        if (((l as import("leaflet").Polygon).feature?.properties as CommuneMeteo | undefined)?.c === sel) {
          (l as import("leaflet").Path).bringToFront();
        }
      });
    }
  }
  useEffect(peindre, [sols, k, sel, repereDe]);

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
  const nomOption = (o: number) => {
    const avant = sols ? sols.jours.length - 1 - o : 0;
    return avant === 0 ? "Dernier jour publié" : avant === 7 ? "Une semaine avant" : avant === 28 ? "Quatre semaines avant" : `${avant} jours avant`;
  };

  return (
    <div className="absolute inset-0 flex flex-col md:flex-row">
      <aside className="shrink-0 border-b border-border bg-surface md:w-80 md:overflow-auto md:border-b-0 md:border-r">
        <div className="px-3 pt-2 md:px-4 md:pt-4">
          <ChoixCarte />
          <h2 className="text-sm font-semibold text-fg md:text-base">
            Indice des sols Météo-France{sols ? ` du ${jourTexte(sols.jusqua, true).replace(/^\S+ /, "")}` : ""}
          </h2>
          <div
            ref={cases}
            role="radiogroup"
            aria-label="Jour affiché"
            className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-2 md:mx-0 md:mt-2 md:flex-col md:gap-1 md:overflow-visible md:px-0"
          >
            {(sols ? options : [0]).map((o, i) => {
              const r = sols && liste.length ? resume(sols, liste, o) : null;
              const actif = sols ? o === k : i === 0;
              return (
                <button
                  key={o}
                  type="button"
                  role="radio"
                  aria-checked={actif}
                  onClick={() => setChoix(o)}
                  className={`shrink-0 rounded-lg border px-3 py-1.5 text-left text-sm ${
                    actif ? "border-navy bg-navy text-white" : "border-border bg-surface text-fg hover:bg-surface-2"
                  }`}
                >
                  <span className="flex items-baseline justify-between gap-3 max-md:flex-col max-md:gap-0">
                    <span className="whitespace-nowrap font-medium">{sols ? jourTexte(sols.jours[o]) : "Dernier jour"}</span>
                    <span className={`whitespace-nowrap text-xs ${actif ? "text-white/85" : "text-muted"}`}>
                      {r ? `${r.pleines} commune${r.pleines > 1 ? "s" : ""} au sol plein` : sols ? "n.d." : "…"}
                    </span>
                  </span>
                  <span className={`hidden text-xs md:block ${actif ? "text-white/85" : "text-muted"}`}>{nomOption(o)}</span>
                  {r && <Repartition r={r} />}
                </button>
              );
            })}
          </div>
        </div>
        <div className="px-3 pb-2 md:hidden">
          <Legende />
        </div>
        <div className="hidden space-y-3 px-4 pb-4 md:block">
          <Reperes liste={lesReperes} carte={carte} erreurPluie={erreurPluie} />
          <Legende />
          <Explications sols={sols} erreur={erreur} comp={comp} />
        </div>
      </aside>

      <div className="relative min-h-0 flex-1">
        <div ref={host} className="absolute inset-0 z-0 bg-surface-2" aria-label="Carte de l’indice des sols Météo-France par commune" />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] flex gap-2 p-2 md:p-3">
          <label className="pointer-events-auto">
            <span className="sr-only">Commune</span>
            <input
              list="communes-sols"
              value={recherche}
              onChange={(e) => choisirCommune(e.target.value)}
              placeholder="Commune"
              className="w-44 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-fg shadow-sm md:w-56"
            />
          </label>
          <datalist id="communes-sols">
            {liste.map((c) => (
              <option key={c.c} value={c.n} />
            ))}
          </datalist>
        </div>
        {!sols && (
          <div className="pointer-events-none absolute inset-0 z-[400] flex items-center justify-center p-6">
            <p className="rounded-lg bg-surface/95 px-4 py-2 text-center text-sm text-muted shadow">
              {erreur ? `Humidité des sols non lue. ${erreur}` : "Lecture de l’humidité des sols…"}
            </p>
          </div>
        )}
        {choisie && sols && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[600] flex max-h-[62%] md:inset-x-auto md:bottom-auto md:right-3 md:top-3 md:max-h-[calc(100%-1.5rem)] md:w-[24rem]">
            <div className="flex w-full flex-col">
              <FicheCommune commune={choisie} sols={sols} carte={carte} repere={repereDe.get(choisie.c)} comp={comp} fermer={() => setSel(null)} />
            </div>
          </div>
        )}
        <details className="absolute bottom-2 left-2 z-[500] max-w-[calc(100%-4.5rem)] rounded-lg border border-border bg-surface/95 px-2.5 py-1.5 shadow-sm md:hidden">
          <summary className="cursor-pointer text-xs font-medium text-fg">
            {lesReperes?.length ? `Forte pluie sur sol plein : ${lesReperes.length} commune${lesReperes.length > 1 ? "s" : ""}` : "Repère et sources"}
          </summary>
          <div className="mt-1 max-h-[45vh] space-y-2 overflow-auto">
            <Reperes liste={lesReperes} carte={carte} erreurPluie={erreurPluie} />
            <Explications sols={sols} erreur={erreur} comp={comp} />
          </div>
        </details>
      </div>
    </div>
  );
}

function Explications({ sols, erreur, comp }: { sols: SolsCommunes | null; erreur: string | null; comp: SolsComparaisons | null }) {
  if (!sols) return null;
  const aujourdhui = parisHourIso().slice(0, 10);
  const retard = retardJours(sols.jusqua, aujourdhui);
  return (
    <div className="space-y-1.5 text-xs leading-snug text-muted">
      {retard > RETARD_JOURS && (
        <p className="rounded-[8px] border border-dashed border-warn px-2 py-1.5 text-fg">
          <strong className="text-warn">Valeurs anciennes :</strong> Météo-France n’a rien publié après le {jourTexte(sols.jusqua, true)} (
          {retard} jours). Le sol a pu changer depuis.
        </p>
      )}
      <p>
        Météo-France, valeurs du <strong className="text-fg">{jourTexte(sols.jusqua, true)}</strong>. Pas une prévision.
      </p>
      {erreur && <p className="text-warn">Dernière relecture en échec : {erreur}.</p>}
      <FaceHivers comp={comp} />
      <p>
        <a className="underline" href="/notice#sols">Détails dans la notice</a>.
      </p>
    </div>
  );
}
