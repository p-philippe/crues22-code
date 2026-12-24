import { createFileRoute } from "@tanstack/react-router";
import {
  AvisRefuse,
  cleValide,
  enregistrerAvis,
  limiteDebit,
  lireAvis,
  lireEnvoi,
  signatureValide,
} from "@/lib/server/avis.server";

const NO_STORE = { "Cache-Control": "no-store" };
/** Un avis tient en quelques centaines d'octets ; au-delà, ce n'est pas un avis. */
const TAILLE_MAX = 4096;

export const Route = createFileRoute("/api/avis")({
  server: {
    handlers: {
      /** Envoi d'un avis depuis le bouton « Votre avis ». */
      POST: async ({ request }) => {
        try {
          const brut = await request.text();
          if (brut.length > TAILLE_MAX) throw new AvisRefuse("avis trop long", 413);
          let corps: unknown;
          try {
            corps = JSON.parse(brut);
          } catch {
            throw new AvisRefuse("avis illisible", 400);
          }
          const avis = lireEnvoi(corps);
          // Robot (champ piège, saisie éclair) : même réponse, rien de gardé.
          if (!avis) return Response.json({ ok: true }, { headers: NO_STORE });
          const adresse =
            request.headers.get("x-real-ip") ??
            request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
            "inconnue";
          await limiteDebit(adresse);
          await enregistrerAvis(avis);
          return Response.json({ ok: true }, { headers: NO_STORE });
        } catch (err) {
          const status = err instanceof AvisRefuse ? err.status : 500;
          const message =
            err instanceof AvisRefuse ? err.message : "avis non enregistré, réessayez plus tard";
          if (!(err instanceof AvisRefuse)) console.error("avis", err);
          return Response.json({ error: message }, { status, headers: NO_STORE });
        }
      },
      /**
       * Lecture des avis, pour la synthèse hebdomadaire : requête signée par
       * la clé privée de lecture (`node scripts/lire-avis.mjs <clé.pem>`), ou
       * clé AVIS_CLE_LECTURE si elle est définie (en-tête « X-Avis-Cle »).
       * `?depuis=2026-12-01` (par défaut : les 7 derniers jours).
       */
      GET: async ({ request }) => {
        const auth = request.headers.get("authorization");
        const cle =
          request.headers.get("x-avis-cle") ?? (auth?.startsWith("Bearer ") ? auth.slice(7) : null);
        const signee = signatureValide(
          request.headers.get("x-avis-horodatage"),
          request.headers.get("x-avis-signature"),
        );
        if (!signee && !cleValide(cle)) {
          return Response.json({ error: "non autorisé" }, { status: 401, headers: NO_STORE });
        }
        const q = new URL(request.url).searchParams.get("depuis");
        const depuis =
          q && /^\d{4}-\d{2}-\d{2}/.test(q) && !Number.isNaN(Date.parse(q))
            ? new Date(q).toISOString()
            : new Date(Date.now() - 7 * 86400_000).toISOString();
        const avis = await lireAvis(depuis);
        return Response.json({ depuis, nombre: avis.length, avis }, { headers: NO_STORE });
      },
    },
  },
});
