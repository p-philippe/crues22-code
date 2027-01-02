#!/usr/bin/env node
/**
 * Sonde du site Crues 22 : lit le site en ligne comme un visiteur et vérifie
 * qu'il répond, que ses relevés sont récents et que sa vigilance est celle de
 * Vigicrues (flux InfoVigiCru lu directement). Règles : sonde-regles.mjs.
 *
 *   node scripts/sonde.mjs [--complet] [--site URL] [--json rapport.json] [--captures dossier]
 *
 * Légère (toutes les 6 h, .github/workflows/sonde.yml) : API, pages, vigilance,
 * archivage horaire.
 * Complète (--complet, une fois par jour) : en plus, marées (clé api-maree.fr)
 * et les pages ouvertes dans un navigateur (erreurs JavaScript, carte dessinée,
 * captures d'écran). Le navigateur vient de `playwright` ou `playwright-core`
 * (variable SONDE_CANAL=chrome pour le Chrome installé sur la machine).
 *
 * Comme le navigateur, la sonde relit un relevé trop ancien (le site le
 * recalcule en arrière-plan) avant de le juger, et refait tous les contrôles
 * une fois, 90 s plus tard, avant de conclure à une erreur.
 *
 * Code de sortie : 1 si une erreur demeure, 0 sinon (avertissements compris).
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  bilan,
  erreur,
  frais,
  niveauxOfficiels,
  ok,
  rapport,
  situation,
  verifHydro,
  verifMarees,
  verifPage,
  verifPrevision,
  verifRelief,
  verifArchive,
  verifSituation,
  verifVigilance,
} from "./sonde-regles.mjs";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const INFOVIGICRU = "https://www.vigicrues.gouv.fr/services/1/InfoVigiCru.geojson/";

const args = process.argv.slice(2);
const opt = (nom, defaut) => {
  const i = args.indexOf(nom);
  return i >= 0 ? args[i + 1] : defaut;
};
const COMPLET = args.includes("--complet");
const SITE = (opt("--site", process.env.SONDE_SITE) || "https://crues22.vercel.app").replace(
  /\/$/,
  "",
);
const SORTIE_JSON = opt("--json");
const CAPTURES = opt("--captures");

const STATIONS = JSON.parse(readFileSync(join(RACINE, "src/lib/crues/stations.json"), "utf8"));
const CODES = STATIONS.map((s) => s.code);
const TRONCONS = [...new Set(STATIONS.map((s) => s.troncon).filter(Boolean))].sort();

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = { "User-Agent": "crues22-sonde (+https://crues22.vercel.app)" };

async function lire(url, delai = 60_000) {
  const res = await fetch(url, {
    headers: UA,
    signal: AbortSignal.timeout(delai),
    redirect: "follow",
  });
  const corps = await res.text();
  return {
    status: res.status,
    type: res.headers.get("content-type") ?? "",
    taille: corps.length,
    corps,
  };
}

/** JSON d'une API du site ; relu jusqu'à 3 fois, hors cache, s'il n'est pas assez récent. */
async function api(chemin, estFrais) {
  let j;
  for (let essai = 0; essai < 4; essai++) {
    const url = `${SITE}${chemin}${essai ? `?r=${Date.now()}` : ""}`;
    try {
      const r = await lire(url);
      try {
        j = JSON.parse(r.corps);
      } catch {
        j = { error: `HTTP ${r.status}, réponse qui n'est pas du JSON` };
      }
      if (r.status !== 200 && !j.error) j.error = `HTTP ${r.status}`;
    } catch (e) {
      j = { error: e.name === "TimeoutError" ? "délai dépassé (60 s)" : String(e.message || e) };
    }
    if (j.error || !estFrais || estFrais(j, Date.now())) return j;
    await attendre(20_000);
  }
  return j;
}

/** Niveaux officiels des tronçons, lus sur Vigicrues (deux tentatives) ; null si illisible. */
async function infoVigiCru() {
  for (let essai = 1; essai <= 2; essai++) {
    try {
      const r = await lire(INFOVIGICRU, 45_000);
      if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
      return niveauxOfficiels(JSON.parse(r.corps), TRONCONS);
    } catch (e) {
      console.log(`InfoVigiCru, essai ${essai} : ${e.message || e}`);
      if (essai === 1) await attendre(10_000);
    }
  }
  return null;
}

async function pages() {
  const liste = [
    ["Page d'accueil", "/", "text/html"],
    ["Notice", "/notice", "text/html"],
    ["Licence", "/licence/", "text/html"],
    ["Carte 3D : page", "/relief/", "text/html"],
    ["Carte 3D : programme", "/relief/app.js?v=8", "javascript"],
    ["Visite guidée", "/explication/", "text/html"],
    ["Zones PPR", "https://crues22-mcp-git.vercel.app/carte/zones-ppr.json", "json"],
    // Pages restées ouvertes depuis une version précédente.
    ["Ancienne adresse des communes", "/meteo/communes.json", "json"],
  ];
  return (
    await Promise.all(
      liste.map(([nom, chemin, type]) =>
        lire(new URL(chemin, SITE).href)
          .then((r) => verifPage(nom, r, type))
          .catch((e) => [erreur(nom, String(e.message || e))]),
      ),
    )
  ).flat();
}

/** Contrôle complet : les pages dans un vrai navigateur. */
async function navigateur() {
  // import() ignore NODE_PATH : require() le suit (Playwright installé globalement).
  const exiger = createRequire(import.meta.url);
  let pw = null;
  for (const mod of ["playwright", "playwright-core"]) {
    pw = await import(mod).catch(() => null);
    if (!pw) {
      try {
        pw = exiger(mod);
      } catch {
        /* module suivant */
      }
    }
    if (pw) break;
  }
  if (!pw) return [erreur("Navigateur", "playwright introuvable : contrôle des pages impossible")];
  const chromium = pw.chromium ?? pw.default?.chromium;
  const nav = await chromium.launch(
    process.env.SONDE_CANAL ? { channel: process.env.SONDE_CANAL } : {},
  );
  if (CAPTURES) mkdirSync(CAPTURES, { recursive: true });
  const cas = [
    {
      nom: "Navigateur : accueil",
      chemin: "/",
      pret: ".leaflet-container",
      verif: () => ({
        tuiles: document.querySelectorAll(".leaflet-tile-loaded").length,
        compteur: /\d+\/\d+ stations à jour/.test(document.body.innerText),
      }),
      juge: (v) =>
        !v.compteur
          ? "compteur des stations absent"
          : v.tuiles === 0
            ? "fond de carte non chargé"
            : null,
    },
    {
      nom: "Navigateur : carte 3D",
      chemin: "/relief/",
      pret: "canvas",
      verif: () => ({ secours: /relevé de secours du/.test(document.body.innerText) }),
      juge: (v) => (v.secours ? "relevé de secours affiché : l'API ne répond pas à la page" : null),
    },
    {
      nom: "Navigateur : notice",
      chemin: "/notice",
      pret: "h1",
      verif: () => ({}),
      juge: () => null,
    },
    {
      nom: "Navigateur : visite guidée",
      chemin: "/explication/",
      pret: "canvas, img",
      verif: () => ({}),
      juge: () => null,
    },
  ];
  const out = [];
  try {
    for (const c of cas) {
      const page = await nav.newPage({ viewport: { width: 1280, height: 800 } });
      const fautes = [];
      const reseau = [];
      page.on("pageerror", (e) => fautes.push(e.message));
      page.on("console", (m) => {
        if (m.type() !== "error") return;
        (/Failed to load resource|net::ERR_/.test(m.text()) ? reseau : fautes).push(
          m.text().slice(0, 160),
        );
      });
      try {
        const r = await page.goto(SITE + c.chemin, { waitUntil: "load", timeout: 60_000 });
        await page.waitForSelector(c.pret, { timeout: 60_000 });
        await page.waitForTimeout(5_000);
        const probleme = c.juge(await page.evaluate(c.verif));
        if (CAPTURES)
          await page.screenshot({
            path: join(CAPTURES, `${c.chemin.replace(/\W+/g, "_") || "_"}.png`),
          });
        if (r?.status() !== 200) out.push(erreur(c.nom, `HTTP ${r?.status()}`));
        else if (fautes.length)
          out.push(erreur(c.nom, `erreur JavaScript : ${fautes.slice(0, 2).join(" ; ")}`));
        else if (probleme) out.push(erreur(c.nom, probleme));
        else if (reseau.length)
          out.push({
            nom: c.nom,
            statut: "avertissement",
            detail: `${reseau.length} ressource(s) non chargée(s)`,
          });
        else out.push(ok(c.nom, "affichée sans erreur"));
      } catch (e) {
        out.push(erreur(c.nom, String(e.message || e).split("\n")[0]));
      } finally {
        await page.close();
      }
    }
  } finally {
    await nav.close();
  }
  return out;
}

async function tour() {
  const [hydro, vigilance, sit, prev, relief, officiel, statiques, marees, archive] =
    await Promise.all([
      api("/api/hydro", frais.hydro),
      api("/api/vigilance"),
      api("/api/situation"),
      api("/api/prevision-j0"),
      api("/api/relief", frais.relief),
      infoVigiCru(),
      pages(),
      COMPLET ? api("/api/coefficient") : null,
      api("/api/archive"),
    ]);
  const now = Date.now();
  const controles = [
    ...verifHydro(hydro, { stations: STATIONS, now }),
    ...verifVigilance(vigilance, officiel, { codes: TRONCONS, now }),
    ...verifSituation(sit, { now }),
    ...verifPrevision(prev, { codes: CODES, now }),
    ...verifRelief(relief, { codes: CODES, now }),
    ...verifArchive(archive, { now }),
    ...statiques,
    // Contrôles propres à la sonde complète : marqués, pour son ticket à elle.
    ...(COMPLET ? verifMarees(marees).map((c) => ({ ...c, complet: true })) : []),
  ];
  return { controles, situation: situation({ hydro, vigilance, stations: STATIONS, now }) };
}

const debut = Date.now();
let res = await tour();
if (bilan(res.controles).statut === "erreur") {
  console.log("Erreur au premier passage : nouvelle lecture dans 90 s.");
  await attendre(90_000);
  res = await tour();
}
if (COMPLET) {
  const vus = await navigateur().catch((e) => [erreur("Navigateur", String(e.message || e))]);
  res.controles.push(...vus.map((c) => ({ ...c, complet: true })));
}

const { statut, empreinte } = bilan(res.controles);
const texte = rapport({
  site: SITE,
  mode: COMPLET ? "complet" : "léger",
  debut,
  duree: (Date.now() - debut) / 1000,
  controles: res.controles,
  situation: res.situation,
});
console.log(texte);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, texte);
if (SORTIE_JSON) {
  writeFileSync(
    SORTIE_JSON,
    JSON.stringify(
      {
        site: SITE,
        mode: COMPLET ? "complet" : "leger",
        debut: new Date(debut).toISOString(),
        statut,
        empreinte,
        situation: res.situation,
        controles: res.controles,
        rapport: texte,
      },
      null,
      2,
    ),
  );
}
process.exit(statut === "erreur" ? 1 : 0);
