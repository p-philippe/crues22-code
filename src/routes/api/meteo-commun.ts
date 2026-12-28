import { createFileRoute } from "@tanstack/react-router";
import { loadMeteoCommune } from "@/lib/server/meteo.server";

/** Lecture horaire commune d'Open-Meteo, pour le connecteur Crues 22 et Ruissellement 22. */
export const Route = createFileRoute("/api/meteo-commun")({
  server: {
    handlers: {
      GET: async () => {
        try {
          return Response.json(await loadMeteoCommune(), {
            headers: { "Cache-Control": "public, s-maxage=120" },
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "meteo";
          return Response.json(
            { error: message },
            { status: 502, headers: { "Cache-Control": "no-store" } },
          );
        }
      },
    },
  },
});
