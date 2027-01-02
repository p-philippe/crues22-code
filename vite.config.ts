import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";

// Construction : TanStack Start (React) ; sortie Vercel produite par Nitro.

/**
 * En-têtes de sécurité, sur toutes les réponses (pages, API, fichiers de
 * `public/`). Ils passent par Nitro : la sortie Vercel est écrite par Nitro
 * (`.vercel/output/config.json`), les `headers` d'un vercel.json n'y seraient
 * pas repris. Pas de politique de sources de scripts pour l'instant (scripts
 * d'hydratation en ligne, three.js, tuiles IGN, webcams) : seulement
 * l'interdiction d'être encadré par un autre site.
 */
const SECURITY_HEADERS = {
  "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
};
/**
 * Anciennes adresses des fichiers de carte, passés chez le connecteur : une page
 * restée ouverte depuis une version précédente les demande encore.
 */
const CONNECTEUR = "https://crues22-mcp-git.vercel.app";
const ANCIENNES_ADRESSES = [
  ["^/meteo/communes\\.json$", "/carte/communes.json"],
  ["^/ppr/zones\\.json$", "/carte/zones-ppr.json"],
  ["^/relief/stations\\.json$", "/stations.json"],
  ["^/relief/sim/([A-Za-z0-9_]+)\\.json$", "/carte/simulation/$1.json"],
].map(([src, vers]) => ({ src, status: 307, headers: { Location: CONNECTEUR + vers } }));

export default defineConfig(({ command, isPreview }) => ({
  server: { host: "0.0.0.0", port: 8080, strictPort: true },
  preview: { host: "127.0.0.1", port: 8081, strictPort: true },
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    tanstackStart(),
    ...(command === "build" || isPreview ? [nitro({
            preset: "vercel",
            // Route placée en tête du config.json, avec `continue` : les en-têtes
            // s'ajoutent puis le routage suit (fichiers, puis fonction). Un
            // routeRules « headers » serait écrit sans `continue` et arrêterait
            // le routage avant la fonction.
            vercel: {
              config: {
                routes: [{ src: "/(.*)", headers: SECURITY_HEADERS, continue: true }, ...ANCIENNES_ADRESSES],
                // Archivage horaire (src/routes/api/archive.ts) : Schedule
                // Vercel déclaré dans la sortie de construction, comme les
                // routes. Offre gratuite : à ± 15 min près (jitter imposé).
                schedules: { archive: { schedule: "7 * * * *", path: "/api/archive" } },
              } as Record<string, unknown>,
            },
          }),] : []),
    viteReact(),
  ],
}));
