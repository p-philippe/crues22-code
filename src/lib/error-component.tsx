import type { ErrorComponentProps } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";

/** Erreur imprévue d'une page : message, et un bouton pour recharger. */
export function AppErrorComponent({ error }: ErrorComponentProps) {
  const detail = error instanceof Error && error.message ? error.message : typeof error === "string" ? error : "";
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-bg px-6 text-center text-fg">
      <TriangleAlert className="size-10 text-vigi-3" aria-hidden="true" />
      <h1 className="text-lg font-semibold">La page n’a pas pu s’afficher</h1>
      {detail && <p className="max-w-md text-sm break-words text-muted">{detail}</p>}
      <button
        type="button"
        onClick={() => location.reload()}
        className="mt-2 h-11 rounded-full bg-navy px-5 text-sm font-medium text-white hover:bg-navy-2"
      >
        Recharger
      </button>
    </main>
  );
}
