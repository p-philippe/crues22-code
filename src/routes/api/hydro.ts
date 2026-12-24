import { createFileRoute } from "@tanstack/react-router";
import { loadHydro } from "@/lib/server/hydro.server";

export const Route = createFileRoute("/api/hydro")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const snap = await loadHydro();
          // CDN : 1 min frais, puis le dernier relevé servi d'emblée (daté)
          // pendant le recalcul, jusqu'à 24 h : jamais d'accueil vide ; la page
          // relit 20 s plus tard. Une relecture de secours (stale) n'est
          // gardée que 20 s.
          return Response.json(snap, {
            headers: {
              "Cache-Control": snap.stale
                ? "public, s-maxage=20"
                : "public, s-maxage=60, stale-while-revalidate=86400",
            },
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "hydro";
          return Response.json({ error: message }, { status: 502, headers: { "Cache-Control": "no-store" } });
        }
      },
    },
  },
});
