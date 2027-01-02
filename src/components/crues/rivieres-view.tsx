/**
 * Onglet Rivières : le résumé et les trois stations les plus proches d'une crue
 * passée ; le tableau des 27 stations et la prévision 48 h sont à un appui. Dès
 * que quelque chose sort du calme, le tableau s'ouvre de lui-même.
 */
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { twMerge } from "tailwind-merge";
import { STATIONS } from "@/lib/crues/catalog";
import { firstRef, isFresh, isShown, stationLevel } from "@/lib/crues/client";
import { fmtM } from "@/lib/crues/format";
import { ecartCrue } from "@/lib/crues/repere";
import { useApp } from "@/lib/crues/store";
import { clockParis } from "@/lib/crues/time";
import type { Station } from "@/lib/crues/types";
import { LevelBadge } from "./badge";
import { NoteStations } from "./etat-donnees";
import { classeOf, echeanceOf, hauteurMot, resumeRisque, usePrevision } from "./prevision-j0-commun";
import { PrevisionJ0View } from "./prevision-j0-view";
import { StationsView } from "./stations-view";

function Ligne({ st, prevision }: { st: Station; prevision: ReturnType<typeof usePrevision>["data"] }) {
  const snapshot = useApp((s) => s.snapshot);
  const vigilance = useApp((s) => s.vigilance);
  const setSelected = useApp((s) => s.setSelected);
  const [ouvert, setOuvert] = useState(false);
  const o = snapshot?.observations[st.code];
  const h = o?.heightM;
  if (h == null) return null;
  const p = prevision?.stations.find((s) => s.code === st.code);
  return (
    <li className="border-b border-border/60 last:border-0">
      <button
        type="button"
        aria-expanded={ouvert}
        onClick={() => setOuvert((v) => !v)}
        className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left"
      >
        <LevelBadge level={stationLevel(st, snapshot, vigilance)} compact />
        <span className="min-w-0">
          <span className="block font-medium text-fg">{st.name}</span>
          <span className="block text-xs text-muted">{st.river}</span>
        </span>
        <span className="ml-auto max-w-[55%] shrink-0 text-right">
          <span className="block font-semibold tabular-nums text-fg">{fmtM(h)}</span>
          <span className="block text-xs text-muted">{ecartCrue(h, st)}</span>
          {!isFresh(o) && o?.date && (
            <span className="block text-xs text-warn">à {clockParis(new Date(o.date))}</span>
          )}
        </span>
        <ChevronDown className={twMerge("size-4 shrink-0 text-muted", ouvert && "rotate-180")} />
      </button>
      {ouvert && (
        <div className="space-y-2 px-3 pb-3">
          {p && (
            <div className="grid grid-cols-2 gap-2">
              {(["demain", "apresDemain"] as const).map((k) => {
                const e = echeanceOf(p, k);
                const c = classeOf(e?.probabilite);
                const mot = hauteurMot(e?.hauteur?.haute);
                return (
                  <div key={k} className="rounded-lg bg-surface-2 px-2.5 py-2 text-sm">
                    <p className="text-xs uppercase text-muted">
                      {k === "demain" ? "Demain" : "Après-demain"}
                    </p>
                    <p className="font-semibold text-fg">{mot ? `jusqu’à ${mot}` : "hauteur non calculée"}</p>
                    <p className="text-xs text-muted">{c ? c.phrase : "risque non calculé"}</p>
                  </div>
                );
              })}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelected(st.code)}
              className="h-11 flex-1 rounded-full border border-border px-4 text-sm font-medium text-accent"
            >
              Fiche de la station
            </button>
            <a
              href={`/relief/?station=${st.code}`}
              className="inline-flex h-11 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-navy px-4 text-sm font-medium text-white"
            >
              Simuler une inondation ici ›
            </a>
          </div>
        </div>
      )}
    </li>
  );
}

function Repli({
  ouvert,
  onClick,
  children,
}: {
  ouvert: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={ouvert}
      onClick={onClick}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-navy bg-surface text-sm font-semibold text-navy"
    >
      {children}
      <ChevronDown className={twMerge("size-4", ouvert && "rotate-180")} />
    </button>
  );
}

export function RivieresView() {
  const snapshot = useApp((s) => s.snapshot);
  const vigilance = useApp((s) => s.vigilance);
  const { data } = usePrevision();
  // null : pas de choix du visiteur, le tableau suit la situation.
  const [tableau, setTableau] = useState<boolean | null>(null);
  const [detail, setDetail] = useState(false);

  // Sans hauteur lue, le tableau sait dire pourquoi et proposer de relire.
  if (!snapshot) return <StationsView />;

  const mesurees = STATIONS.map((st) => ({ st, o: snapshot.observations[st.code] }))
    .filter(({ o }) => isShown(o) && o?.heightM != null)
    .map(({ st, o }) => ({ st, o: o!, ecart: o!.heightM! - firstRef(st) }))
    .sort((a, b) => b.ecart - a.ecart);
  const enCrue = mesurees.filter((m) => m.ecart >= 0).length;
  const enHausse = mesurees.filter((m) => m.o.trendLabel === "hausse").length;
  const risques = data
    ? (["demain", "apresDemain"] as const).map((k) =>
        resumeRisque(data.stations, k, data.evaluation.annonces.seuil),
      )
    : null;
  const calme =
    enCrue === 0 &&
    enHausse === 0 &&
    !!vigilance &&
    vigilance.maxLevel === 0 &&
    !risques?.some((r) => r.eleve.length);
  const ouvert = tableau ?? !calme;

  const titre = !mesurees.length
    ? "Aucune mesure récente des rivières"
    : enCrue
      ? `${enCrue} station${enCrue > 1 ? "s" : ""} au niveau d’une crue passée ou au-dessus`
      : "Aucune rivière mesurée n’atteint ses crues connues";
  const risque = !risques
    ? "Prévision à 48 h non lue."
    : risques.every((r) => !r.possible.length && r.inconnues === 0)
      ? "Risque faible demain et après-demain (prévision expérimentale)."
      : `Demain : ${risques[0]!.titre.toLowerCase()}. Après-demain : ${risques[1]!.titre.toLowerCase()} (prévision expérimentale).`;

  return (
    <div className="pb-6">
      <div className="mx-auto w-full max-w-3xl space-y-3 px-3 py-3">
        <section className="rounded-xl border border-border bg-surface px-4 py-3">
          <h2 className="text-lg font-bold leading-snug text-fg">{titre}</h2>
          {mesurees.length > 0 && (
            <p className="mt-1 text-sm text-muted">
              {enHausse ? `${enHausse} en hausse.` : "Aucune en hausse."} {risque}
            </p>
          )}
        </section>
        <NoteStations />
        {mesurees.length > 0 && (
          <>
            <h3 className="text-sm text-muted">Les plus proches d’une crue passée</h3>
            <ul className="overflow-hidden rounded-xl border border-border bg-surface">
              {mesurees.slice(0, 3).map(({ st }) => (
                <Ligne key={st.code} st={st} prevision={data} />
              ))}
            </ul>
          </>
        )}
        <Repli ouvert={ouvert} onClick={() => setTableau(!ouvert)}>
          {`${ouvert ? "Replier" : "Voir"} les ${STATIONS.length} stations`}
        </Repli>
      </div>
      {ouvert && <StationsView />}
      <div className="mx-auto w-full max-w-3xl px-3 py-2">
        <Repli ouvert={detail} onClick={() => setDetail((v) => !v)}>
          {`${detail ? "Replier" : "Voir"} la prévision 48 h en détail`}
        </Repli>
      </div>
      {detail && <PrevisionJ0View />}
    </div>
  );
}
