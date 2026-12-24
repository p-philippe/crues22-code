/**
 * Marqueur Leaflet activable au clavier. Leaflet le rend focusable (role="button",
 * tabindex="0") mais Entrée et Espace n'y déclenchaient rien : on les relie à la même
 * action que le clic, et on donne au marqueur un nom accessible.
 */
export function activateOnKeys(el: HTMLElement | undefined, label: string, act: () => void) {
  if (!el) return;
  el.setAttribute("aria-label", label);
  el.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    act();
  });
}
