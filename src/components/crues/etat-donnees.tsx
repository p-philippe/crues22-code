/**
 * État des lectures : l'avertissement « stations sans mesure », toujours visible,
 * et « À propos des données » (l'ancienne barre du bas), replié.
 */
import { STATIONS } from "@/lib/crues/catalog";
import { isFresh, isShown, stationLevel } from "@/lib/crues/client";
import { VIGI_LABEL } from "@/lib/crues/colors";
import { useApp } from "@/lib/crues/store";
import { clockParis, whenParis } from "@/lib/crues/time";
import type { AlertCard, VigiLevel } from "@/lib/crues/types";
import { LegendePastilles } from "./overlays";

function compte() {
  const { snapshot, vigilance } = useApp.getState();
  const now = Date.now();
  const obs = (code: string) => snapshot?.observations[code];
  return {
    fresh: STATIONS.filter((s) => isFresh(obs(s.code), now)).length,
    muettes: snapshot ? STATIONS.filter((s) => !isShown(obs(s.code), now)) : [],
    anciennes: STATIONS.filter((s) => isShown(obs(s.code), now) && !isFresh(obs(s.code), now)).length,
    // Dernière mesure publiée par Hub'Eau, toutes stations : dit le retard du service.
    derniere: Math.max(...STATIONS.map((s) => Date.parse(obs(s.code)?.date ?? "") || 0)),
    niveaux: [0, 1, 2, 3].map(
      (l) => STATIONS.filter((s) => s.troncon && stationLevel(s, snapshot, vigilance) === l).length,
    ),
  };
}

/** Stations sans mesure, ou mesures en retard : jamais passées sous silence. */
export function NoteStations() {
  const snapshot = useApp((s) => s.snapshot);
  if (!snapshot) return null;
  const { muettes, fresh, anciennes, derniere } = compte();
  const notes: string[] = [];
  if (muettes.length) {
    const noms = muettes.slice(0, 3).map((s) => s.name.replace(/\s*\[.*\]\s*$/, ""));
    notes.push(
      `${muettes.length} station${muettes.length > 1 ? "s" : ""} sans mesure depuis plus de 24 h : ${noms.join(", ")}${muettes.length > 3 ? "…" : ""}.`,
    );
  }
  if (fresh === 0 && derniere > 0) {
    notes.push(`Aucune mesure de moins de 2 h : la dernière publiée date de ${clockParis(new Date(derniere))}.`);
  } else if (anciennes > 0) {
    notes.push(`${anciennes} mesure${anciennes > 1 ? "s" : ""} de plus de 2 h.`);
  }
  if (!notes.length) return null;
  return <p className="text-sm text-warn">{notes.join(" ")}</p>;
}

function Alerte({ label, card }: { label: string; card: AlertCard | undefined }) {
  const n = card?.count;
  return (
    <li>
      {label} :{" "}
      <strong className={n != null && n > 0 ? "text-alert" : "text-fg"}>
        {n == null ? "non lues" : n === 0 ? "aucune commune" : `${n} commune${n > 1 ? "s" : ""}`}
      </strong>
      {card?.ancienne ? " (carte ancienne)" : ""}
    </li>
  );
}

export function AProposDonnees() {
  const snapshot = useApp((s) => s.snapshot);
  const vigilance = useApp((s) => s.vigilance);
  const nextAt = useApp((s) => s.nextAt);
  const c = compte();
  return (
    <details className="rounded-xl border border-border bg-surface px-4 py-2.5 text-sm">
      <summary className="cursor-pointer font-medium text-accent">
        {snapshot ? `${c.fresh}/${STATIONS.length} stations à jour` : `—/${STATIONS.length} stations`} ·
        à propos des données
      </summary>
      <div className="mt-2 space-y-2 text-muted">
        {snapshot && (
          <p>
            Hauteurs lues à {whenParis(new Date(snapshot.fetchedAt))}
            {nextAt ? `, relecture à ${clockParis(new Date(nextAt))}` : ""}. « À jour » : mesure de
            moins de 2 h.
          </p>
        )}
        <p>
          Stations par niveau de vigilance :{" "}
          {c.niveaux
            .map((n, l) => (l === 0 || n > 0 ? `${n} ${VIGI_LABEL[l as VigiLevel].toLowerCase()}` : null))
            .filter(Boolean)
            .join(", ")}
          {STATIONS.some((s) => !s.troncon)
            ? `, ${STATIONS.filter((s) => !s.troncon).length} sans vigilance`
            : ""}
          .
        </p>
        <ul>
          <Alerte label="Alertes pluies intenses (Météo-France)" card={vigilance?.apic} />
          <Alerte label="Alertes crues soudaines (Vigicrues Flash)" card={vigilance?.flash} />
        </ul>
        <LegendePastilles />
        <p>
          « n.d. » veut dire « non disponible », jamais zéro.{" "}
          <a className="underline" href="/notice">
            Notice du site
          </a>
        </p>
      </div>
    </details>
  );
}
