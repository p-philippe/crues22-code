import { createFileRoute } from "@tanstack/react-router";
import { loadTides } from "@/lib/server/coefficient.server";

export const Route = createFileRoute("/api/coefficient")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const days = Number(new URL(request.url).searchParams.get("days") ?? 8);
        return Response.json(await loadTides(Number.isFinite(days) ? days : 8), {
          headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=7200" },
        });
      },
    },
  },
});
