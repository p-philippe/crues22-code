import { createFileRoute } from "@tanstack/react-router";
import { loadPluieMesuree } from "@/lib/server/pluie-mesuree.server";

export const Route = createFileRoute("/api/pluie-mesuree")({
  server: {
    handlers: {
      GET: async () => {
        try {
          return Response.json(await loadPluieMesuree(), {
            headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" },
          });
        } catch (err) {
          // La raison reste dans le journal du serveur : la page dit seulement que la mesure manque.
          console.warn("pluie mesurée non lue :", err instanceof Error ? err.message : err);
          return Response.json({ lu: false, luLe: null, secteurs: {} }, { headers: { "Cache-Control": "no-store" } });
        }
      },
    },
  },
});
