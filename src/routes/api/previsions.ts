import { createFileRoute } from "@tanstack/react-router";
import { loadPrevisions } from "@/lib/server/previsions.server";

export const Route = createFileRoute("/api/previsions")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const pack = await loadPrevisions();
          return Response.json(pack, {
            headers: {
              // Une lecture en échec n'est gardée qu'1 min par le CDN.
              "Cache-Control": pack.lu ? "public, s-maxage=300, stale-while-revalidate=1800" : "public, s-maxage=60",
            },
          });
        } catch (err) {
          const why = err instanceof Error ? err.message : "échec";
          return Response.json(
            { lu: false, error: `simulations Vigicrues non lues (${why})`, published: 0, stations: {} },
            { headers: { "Cache-Control": "no-store" } },
          );
        }
      },
    },
  },
});
