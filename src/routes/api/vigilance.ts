import { createFileRoute } from "@tanstack/react-router";
import { loadVigilance } from "@/lib/server/vigilance.server";

// Vigilance officielle, APIC et Vigicrues Flash (connecteur Crues 22).
export const Route = createFileRoute("/api/vigilance")({
  server: {
    handlers: {
      GET: async () => {
        try {
          return Response.json(await loadVigilance(), {
            headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=1800" },
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "vigilance";
          return Response.json({ error: message }, { status: 502, headers: { "Cache-Control": "no-store" } });
        }
      },
    },
  },
});
