import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import appCss from "../styles.css?url";

const APP_NAME = "Crues 22";
const DESCRIPTION =
  "Démonstrateur libre sur les crues des Côtes-d’Armor : hauteurs en direct, bulletin Vigicrues, pluie, sols et marées, à partir de données libres d’accès.";
const SITE = "https://crues22.vercel.app";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: APP_NAME },
      { name: "description", content: DESCRIPTION },
      { name: "theme-color", content: "#17324d" },
      // Aperçu lors d'un partage (messageries, réseaux).
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: APP_NAME },
      { property: "og:title", content: APP_NAME },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: SITE },
      { property: "og:image", content: `${SITE}/og.jpg` },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:locale", content: "fr_FR" },
      { name: "twitter:card", content: "summary_large_image" },
      // Ajout à l'écran d'accueil (iPhone).
      { name: "apple-mobile-web-app-title", content: APP_NAME },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "icon", type: "image/png", sizes: "180x180", href: "/icon-180.png" },
      { rel: "apple-touch-icon", href: "/icon-180.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "stylesheet", href: appCss },
      // Tuiles du fond de carte (Plan IGN) : connexion ouverte dès le HTML.
      { rel: "preconnect", href: "https://data.geopf.fr", crossOrigin: "anonymous" },
      { rel: "dns-prefetch", href: "https://data.geopf.fr" },
      // Données et fichiers de carte : le connecteur Crues 22.
      { rel: "preconnect", href: "https://crues22-mcp-git.vercel.app" },
    ],
    // Compteur de visites : commun aux pages statiques de `public/`.
    scripts: [{ src: "/frequentation.js", defer: true }],
  }),
  component: () => (
    <html lang="fr" className="antialiased" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="bg-bg text-fg">
        <Outlet />
        <Scripts />
      </body>
    </html>
  ),
});
