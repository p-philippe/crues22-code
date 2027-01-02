import { useApp } from "@/lib/crues/store";

/** Bouton « Pluie / Vent / Sols » en tête des cartes par commune. */
export function ChoixCarte() {
  const carte = useApp((s) => s.carteCommunes);
  const setCarte = useApp((s) => s.setCarteCommunes);
  return (
    <div
      role="radiogroup"
      aria-label="Carte affichée"
      className="mb-2 inline-flex rounded-lg border border-border bg-surface-2 p-0.5 text-sm md:mt-2"
    >
      {(
        [
          ["pluie", "Pluie"],
          ["vent", "Vent"],
          ["sols", "Sols"],
        ] as const
      ).map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={carte === id}
          onClick={() => setCarte(id)}
          className={`min-h-9 rounded-md px-4 py-1 font-medium ${
            carte === id ? "bg-navy text-white shadow-sm" : "text-fg hover:bg-surface"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
