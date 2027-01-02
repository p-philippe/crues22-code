/**
 * Bouton « Votre avis » (bandeau, sur tous les onglets) et son panneau :
 * utile ou non, commentaire facultatif, crue constatée sur le terrain.
 * Anonyme, sans compte, aucun mail : l'avis part sur /api/avis.
 */
import { Check, MessageSquareText, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import { STATIONS } from "@/lib/crues/catalog";
import { useApp } from "@/lib/crues/store";
import type { TabId } from "@/lib/crues/types";

type Onglet = TabId | "sols" | "webcams" | "carte3d";

const NOM_ONGLET: Record<Onglet, string> = {
  accueil: "Aujourd’hui",
  carte: "Carte",
  rivieres: "Rivières",
  meteo: "Pluie et sols",
  sols: "Sols",
  webcams: "Webcams",
  carte3d: "Simulation",
};

const STATIONS_TRIEES = [...STATIONS].sort((a, b) => a.name.localeCompare(b.name, "fr"));

function aujourdhui() {
  return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(new Date());
}

/** Le lien « Votre avis » de la page Simulation (/relief/) ouvre le panneau ici : `/?avis=carte3d` (identifiant gardé pour les avis déjà reçus). */
function ongletDemande(): Onglet | null {
  if (typeof window === "undefined") return null;
  const v = new URLSearchParams(window.location.search).get("avis");
  return v === "carte3d" ? "carte3d" : v != null ? "carte" : null;
}

export function AvisButton() {
  // Les sols et les webcams gardent leur nom dans les avis.
  const tab = useApp((s): Onglet =>
    s.tab === "meteo" && s.carteCommunes === "sols"
      ? "sols"
      : s.tab === "carte" && s.webcams
        ? "webcams"
        : s.tab,
  );
  const [ouvert, setOuvert] = useState<Onglet | null>(null);
  const bouton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const o = ongletDemande();
    if (o) {
      setOuvert(o);
      // L'adresse redevient celle du site : un rechargement ne rouvre pas le panneau.
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  return (
    <>
      <button
        ref={bouton}
        type="button"
        onClick={() => setOuvert(tab)}
        aria-haspopup="dialog"
        className="inline-flex h-11 items-center gap-1.5 rounded-[10px] px-2.5 text-sm font-medium text-white/90 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
      >
        <MessageSquareText className="size-[18px]" aria-hidden />
        <span className="hidden sm:inline">Votre avis</span>
        <span className="max-[359px]:sr-only sm:hidden">Avis</span>
      </button>
      {ouvert && (
        <AvisPanel
          onglet={ouvert}
          onClose={() => {
            setOuvert(null);
            bouton.current?.focus();
          }}
        />
      )}
    </>
  );
}

type Etat = { etape: "saisie" | "envoi" | "merci"; erreur: string | null };

function AvisPanel({ onglet, onClose }: { onglet: Onglet; onClose: () => void }) {
  const id = useId();
  const vigilance = useApp((s) => s.vigilance);
  const ouvertA = useRef(Date.now());
  const panneau = useRef<HTMLDivElement>(null);
  const [utile, setUtile] = useState<"oui" | "non" | null>(null);
  const [commentaire, setCommentaire] = useState("");
  const [crue, setCrue] = useState(false);
  const [station, setStation] = useState("");
  const [lieu, setLieu] = useState("");
  const [jour, setJour] = useState(aujourdhui);
  const [piege, setPiege] = useState("");
  const [etat, setEtat] = useState<Etat>({ etape: "saisie", erreur: null });

  const fermer = useRef(onClose);
  fermer.current = onClose;
  useEffect(() => {
    // Premier choix (« Oui ») au clavier ; Échap ferme.
    panneau.current?.querySelector<HTMLElement>("form button, form textarea")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") fermer.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const lieuManquant = crue && !station && !lieu.trim();
  const vide = !utile && !commentaire.trim() && !crue;
  const peutEnvoyer = !vide && !lieuManquant && etat.etape === "saisie";

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (!peutEnvoyer) return;
    setEtat({ etape: "envoi", erreur: null });
    try {
      const res = await fetch("/api/avis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onglet,
          utile,
          commentaire,
          observation: crue ? { station: station || null, lieu, jour } : null,
          ecran: window.matchMedia("(max-width: 767px)").matches ? "mobile" : "ordinateur",
          vigilance: vigilance?.maxLevel ?? null,
          ouvertDepuisMs: Date.now() - ouvertA.current,
          siteWeb: piege,
        }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(j?.error ?? "avis non envoyé");
      }
      setEtat({ etape: "merci", erreur: null });
    } catch (err) {
      setEtat({
        etape: "saisie",
        erreur: err instanceof Error ? err.message : "avis non envoyé",
      });
    }
  }

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-end justify-center bg-[#0b1a29]/45 sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panneau}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titre`}
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-fg shadow-xl sm:max-w-md sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={`${id}-titre`} className="flex items-center gap-2 text-base font-bold">
            <MessageSquareText className="size-5 text-navy" aria-hidden /> Votre avis
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2"
          >
            <X className="size-5" />
          </button>
        </div>

        {etat.etape === "merci" ? (
          <div className="py-6 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-[#e6f4ea] text-vigi-0">
              <Check className="size-6" aria-hidden />
            </span>
            <p className="mt-3 font-semibold">Merci, votre avis est enregistré.</p>
            <p className="mt-1 text-sm text-muted">Il servira à améliorer le site.</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 h-11 rounded-[10px] bg-navy px-5 text-sm font-semibold text-white hover:bg-navy-2"
            >
              Fermer
            </button>
          </div>
        ) : (
          <form onSubmit={envoyer} className="mt-3 space-y-4" noValidate>
            <fieldset>
              <legend className="text-sm font-semibold">
                L’onglet « {NOM_ONGLET[onglet]} » vous est-il utile ?
              </legend>
              <div className="mt-2 flex gap-2">
                {(
                  [
                    ["oui", "Oui", ThumbsUp],
                    ["non", "Non", ThumbsDown],
                  ] as const
                ).map(([v, label, Icone]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={utile === v}
                    onClick={() => setUtile(utile === v ? null : v)}
                    className={twMerge(
                      "inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[10px] border text-sm font-medium",
                      utile === v
                        ? "border-navy bg-navy text-white"
                        : "border-border bg-surface text-fg hover:bg-surface-2",
                    )}
                  >
                    <Icone className="size-[18px]" aria-hidden /> {label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor={`${id}-com`} className="text-sm font-semibold">
                Un commentaire ? <span className="font-normal text-muted">(facultatif)</span>
              </label>
              <textarea
                id={`${id}-com`}
                value={commentaire}
                onChange={(e) => setCommentaire(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="Ce qui manque, ce qui est peu clair, une erreur…"
                className="mt-1.5 block w-full resize-y rounded-[10px] border border-border bg-surface px-3 py-2 text-sm placeholder:text-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
              />
            </div>

            <div className="rounded-[10px] border border-border bg-surface-2 p-3">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={crue}
                  onChange={(e) => setCrue(e.target.checked)}
                  className="size-5 accent-navy"
                />
                J’ai constaté une crue
              </label>
              {crue && (
                <div className="mt-3 space-y-3">
                  <div>
                    <label htmlFor={`${id}-st`} className="text-xs font-semibold">
                      Près de quelle station ?
                    </label>
                    <select
                      id={`${id}-st`}
                      value={station}
                      onChange={(e) => setStation(e.target.value)}
                      className="mt-1 block h-11 w-full rounded-[10px] border border-border bg-surface px-2 text-sm"
                    >
                      <option value="">Aucune / je ne sais pas</option>
                      {STATIONS_TRIEES.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.name} ({s.river})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <div>
                      <label htmlFor={`${id}-lieu`} className="text-xs font-semibold">
                        Commune ou lieu
                        {!station && <span className="font-normal text-muted"> (obligatoire)</span>}
                      </label>
                      <input
                        id={`${id}-lieu`}
                        value={lieu}
                        onChange={(e) => setLieu(e.target.value)}
                        maxLength={80}
                        placeholder="ex. Lannion, quai d’Aiguillon"
                        className="mt-1 block h-11 w-full rounded-[10px] border border-border bg-surface px-3 text-sm placeholder:text-muted/80"
                      />
                    </div>
                    <div>
                      <label htmlFor={`${id}-jour`} className="text-xs font-semibold">
                        Le
                      </label>
                      <input
                        id={`${id}-jour`}
                        type="date"
                        value={jour}
                        max={aujourdhui()}
                        onChange={(e) => setJour(e.target.value)}
                        className="mt-1 block h-11 rounded-[10px] border border-border bg-surface px-2 text-sm"
                      />
                    </div>
                  </div>
                  <p className="text-xs text-muted">
                    Décrivez ce que vous avez vu dans le commentaire (rue inondée, champ sous
                    l’eau…).
                  </p>
                </div>
              )}
            </div>

            {/* Champ piège : invisible pour un visiteur, rempli par les robots. */}
            <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label>
                Site web
                <input
                  tabIndex={-1}
                  autoComplete="off"
                  value={piege}
                  onChange={(e) => setPiege(e.target.value)}
                />
              </label>
            </div>

            {etat.erreur && (
              <p role="alert" className="text-sm text-alert">
                Avis non envoyé : {etat.erreur}.
              </p>
            )}

            <button
              type="submit"
              disabled={!peutEnvoyer}
              className="h-11 w-full rounded-[10px] bg-navy text-sm font-semibold text-white hover:bg-navy-2 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {etat.etape === "envoi" ? "Envoi…" : "Envoyer"}
            </button>

            <p className="text-xs leading-relaxed text-muted">
              Anonyme : ni compte, ni adresse enregistrée. N’écrivez pas votre nom ni vos
              coordonnées.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
