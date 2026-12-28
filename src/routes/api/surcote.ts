import { createFileRoute } from "@tanstack/react-router";
import { loadSurcote } from "@/lib/server/surcote.server";

export const Route = createFileRoute("/api/surcote")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const pack = await loadSurcote();
          return Response.json(pack, {
            headers: {
              // Une lecture en échec n'est gardée qu'1 min par le CDN.
              "Cache-Control": pack.lu ? "public, s-maxage=600, stale-while-revalidate=3600" : "public, s-maxage=60",
            },
          });
        } catch (err) {
          const why = err instanceof Error ? err.message : "échec";
          return Response.json(
            { lu: false, luLe: null, error: `modèle du Shom non lu (${why})`, ports: [] },
            { headers: { "Cache-Control": "no-store" } },
          );
        }
      },
    },
  },
});
