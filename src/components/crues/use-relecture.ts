import { useEffect } from "react";

/**
 * Lance `run` à l'heure `at` (ms), celle qui est affichée au visiteur. Onglet
 * caché à cette heure : relecture dès son retour. `run` fixe la suivante.
 */
export function useRelecture(at: number | null, run: () => void) {
  useEffect(() => {
    if (at == null) return;
    const lire = () => {
      if (document.visibilityState === "visible" && Date.now() >= at) run();
    };
    // Marge : un minuteur en avance d'une milliseconde ne relirait jamais.
    const id = window.setTimeout(lire, Math.max(0, at - Date.now()) + 50);
    document.addEventListener("visibilitychange", lire);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("visibilitychange", lire);
    };
  }, [at, run]);
}
