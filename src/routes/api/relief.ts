import { createFileRoute } from "@tanstack/react-router";
import { loadReleve } from "@/lib/server/relief.server";

// Relevé en direct de la carte 3D (/relief/). Mis en cache 2 min sur le CDN,
// servi périmé jusqu'à 10 min pendant qu'il se recalcule.
export const Route = createFileRoute("/api/relief")({
  server: {
    handlers: {
      GET: async () => {
        try {
          return Response.json(await loadReleve(), {
            headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" },
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "relief";
          return Response.json({ error: message }, { status: 502, headers: { "Cache-Control": "no-store" } });
        }
      },
    },
  },
});
