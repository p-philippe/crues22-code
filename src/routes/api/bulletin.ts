import { createFileRoute } from "@tanstack/react-router";
import { loadBulletin } from "@/lib/server/bulletin.server";

export const Route = createFileRoute("/api/bulletin")({
  server: {
    handlers: {
      GET: async () => {
        try {
          return Response.json(await loadBulletin(), {
            headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=1800" },
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "bulletin";
          return Response.json({ error: message }, { status: 502 });
        }
      },
    },
  },
});
