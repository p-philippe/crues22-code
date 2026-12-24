import { createFileRoute } from "@tanstack/react-router";
import { loadMeteoPack } from "@/lib/server/meteo.server";

export const Route = createFileRoute("/api/meteo-pack")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const pack = await loadMeteoPack();
          // Open-Meteo se met à jour à l'heure : 5 min de cache, puis le
          // dernier paquet resservi (daté) pendant la relecture, 24 h au plus ;
          // rien si la lecture a échoué.
          return Response.json(pack, {
            headers: {
              "Cache-Control": pack.meteo.length
                ? "public, s-maxage=300, stale-while-revalidate=86400"
                : "no-store",
            },
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "meteo";
          return Response.json({ error: message }, { status: 502 });
        }
      },
    },
  },
});
