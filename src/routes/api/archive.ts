import { createFileRoute } from "@tanstack/react-router";
import { archiver, lireArchive, lireEtat } from "@/lib/server/archive.server";
import { cleValide, signatureValide } from "@/lib/server/avis.server";

const NO_STORE = { "Cache-Control": "no-store" };
const JOUR = /^\d{4}-\d{2}-\d{2}$/;
/** Sans CRON_SECRET valide, un passage n'est accepté que 10 min après le précédent. */
const PASSAGE_LIBRE_MIN_MS = 10 * 60_000;

function secretValide(request: Request) {
  const secret = process.env.CRON_SECRET;
  return !!secret && request.headers.get("authorization") === `Bearer ${secret}`;
}

/** Requête signée par la clé de lecture des avis, ou clé AVIS_CLE_LECTURE. */
function lectureAutorisee(request: Request) {
  return (
    signatureValide(
      request.headers.get("x-avis-horodatage"),
      request.headers.get("x-avis-signature"),
    ) || cleValide(request.headers.get("x-avis-cle"))
  );
}

export const Route = createFileRoute("/api/archive")({
  server: {
    handlers: {
      /**
       * Passage horaire, lancé par le Schedule Vercel « archive » (POST, avec
       * `Authorization: Bearer $CRON_SECRET` quand la variable existe). Sans
       * elle, le passage reste possible mais espacé : il n'écrit de toute
       * façon que ce qui a changé.
       */
      POST: async ({ request }) => {
        if (process.env.CRON_SECRET && !secretValide(request)) {
          return Response.json({ error: "non autorisé" }, { status: 401, headers: NO_STORE });
        }
        if (!secretValide(request)) {
          const { dernierPassage } = await lireEtat();
          if (Date.now() - (Date.parse(dernierPassage ?? "") || 0) < PASSAGE_LIBRE_MIN_MS) {
            return Response.json(
              { error: "passage trop rapproché" },
              { status: 429, headers: NO_STORE },
            );
          }
        }
        try {
          return Response.json(await archiver(), { headers: NO_STORE });
        } catch (err) {
          console.error("archive", err);
          const message = err instanceof Error ? err.message : "archive";
          return Response.json({ error: message }, { status: 500, headers: NO_STORE });
        }
      },
      /**
       * - sans paramètre : état de l'archivage (dernier passage, dernière
       *   écriture), lu par la sonde du site ;
       * - `?essai=1` : ce que ferait un passage, sans rien écrire
       *   (même autorisation que la relecture, ou CRON_SECRET) ;
       * - `?depuis=AAAA-MM-JJ&jusqua=AAAA-MM-JJ[&apres=chemin]` : relecture
       *   de l'archive (31 jours au plus), sur requête signée par la clé de
       *   lecture des avis (`node scripts/lire-archives.mjs`), ou avec la clé
       *   AVIS_CLE_LECTURE si elle existe (en-tête « X-Avis-Cle »).
       */
      GET: async ({ request }) => {
        const q = new URL(request.url).searchParams;
        if (q.get("essai")) {
          // Un essai relit toutes les sources (jusqu'à 40 s) : réservé, comme la relecture.
          if (!secretValide(request) && !lectureAutorisee(request)) {
            return Response.json({ error: "non autorisé" }, { status: 401, headers: NO_STORE });
          }
          try {
            return Response.json(await archiver({ essai: true }), { headers: NO_STORE });
          } catch (err) {
            const message = err instanceof Error ? err.message : "archive";
            return Response.json({ error: message }, { status: 500, headers: NO_STORE });
          }
        }
        const depuis = q.get("depuis");
        if (!depuis) {
          const {
            dernierPassage = null,
            derniereEcriture = null,
            dernierResultat = null,
            emission = null,
          } = await lireEtat();
          return Response.json(
            { dernierPassage, derniereEcriture, dernierResultat, emission },
            { headers: NO_STORE },
          );
        }
        if (!lectureAutorisee(request)) {
          return Response.json({ error: "non autorisé" }, { status: 401, headers: NO_STORE });
        }
        const jusqua = q.get("jusqua") ?? new Date().toISOString().slice(0, 10);
        if (!JOUR.test(depuis) || !JOUR.test(jusqua) || jusqua < depuis) {
          return Response.json({ error: "période illisible" }, { status: 400, headers: NO_STORE });
        }
        if (Date.parse(jusqua) - Date.parse(depuis) > 31 * 86400_000) {
          return Response.json(
            { error: "31 jours au plus par lecture" },
            { status: 400, headers: NO_STORE },
          );
        }
        return Response.json(await lireArchive(depuis, jusqua, q.get("apres")), {
          headers: NO_STORE,
        });
      },
    },
  },
});
