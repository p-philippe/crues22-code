import { createFileRoute } from "@tanstack/react-router";
import { loadMeteoPack } from "@/lib/server/meteo.server";

export const Route = createFileRoute("/api/meteo-pack")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const pack = await loadMeteoPack();
          // Lecture du connecteur, refaite chaque heure : 2 min de cache, puis
          // relue avant de répondre. Resservir l'ancien paquet au premier
          // visiteur montrerait une autre pluie que les autres sites. Le
          // serveur garde lui-même la dernière lecture en cas de panne.
          return Response.json(pack, {
            headers: {
              "Cache-Control": pack.meteo.length
                ? "public, s-maxage=120"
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
