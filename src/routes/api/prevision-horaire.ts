import { createFileRoute } from "@tanstack/react-router";
import { loadPrevisionHoraire } from "@/lib/server/prevision-horaire.server";

export const Route = createFileRoute("/api/prevision-horaire")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const pack = await loadPrevisionHoraire();
          return Response.json(pack, {
            headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1800" },
          });
        } catch (err) {
          const why = err instanceof Error ? err.message : "échec";
          return Response.json(
            { lu: false, error: `prévision expérimentale non lue (${why})`, stations: {} },
            { headers: { "Cache-Control": "no-store" } },
          );
        }
      },
    },
  },
});
