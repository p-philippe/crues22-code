import { createFileRoute } from "@tanstack/react-router";
import { parisParts } from "@/lib/crues/time";
import { loadPrevisionJ0, vigicruesNonLues } from "@/lib/server/prevision-j0.server";

export const Route = createFileRoute("/api/prevision-j0")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const pack = await loadPrevisionJ0();
          // Prévision de la veille : le CDN ne la garde qu'une minute, sans la
          // resservir ensuite, pour ne pas masquer celle du jour. Prévisions
          // Vigicrues incomplètes : une minute aussi.
          const cache =
            pack.emission < parisParts().date
              ? "public, s-maxage=60"
              : vigicruesNonLues(pack)
                ? "public, s-maxage=60, stale-while-revalidate=300"
                : "public, s-maxage=600, stale-while-revalidate=3600";
          return Response.json(pack, { headers: { "Cache-Control": cache } });
        } catch (err) {
          const message = err instanceof Error ? err.message : "prévision";
          return Response.json(
            { error: message },
            { status: 502, headers: { "Cache-Control": "no-store" } },
          );
        }
      },
    },
  },
});
