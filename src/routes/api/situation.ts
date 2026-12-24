import { createFileRoute } from "@tanstack/react-router";
import { loadSituationJournal } from "@/lib/server/situation.server";

export const Route = createFileRoute("/api/situation")({
  server: {
    handlers: {
      GET: async () => {
        try {
          return Response.json(await loadSituationJournal(), {
            headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=900" },
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : "situation";
          return Response.json({ error: message }, { status: 502 });
        }
      },
    },
  },
});
