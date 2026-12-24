#!/usr/bin/env node
/**
 * Télécharge l'archive horaire du site (vigilance, APIC, Flash, prévisions
 * Vigicrues, prévision expérimentale, bulletin du site) sur une période, un
 * fichier JSON par instantané, comme elle est rangée sur le site :
 *
 *   node scripts/lire-archives.mjs <cle-privee.pem> <depuis AAAA-MM-JJ> [jusqua] [dossier] [site]
 *
 * Même clé privée de lecture que scripts/lire-avis.mjs (requête signée,
 * Ed25519). Périodes de plus de 31 jours : découpées ici en tranches.
 * Dossier par défaut : archives-crues22/.
 */
import { createPrivateKey, sign } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const [
  cheminCle,
  depuis,
  jusqua = new Date().toISOString().slice(0, 10),
  dossier = "archives-crues22",
  site = "https://crues22.vercel.app",
] = process.argv.slice(2);
if (!cheminCle || !/^\d{4}-\d{2}-\d{2}$/.test(depuis ?? "")) {
  console.error(
    "usage : node scripts/lire-archives.mjs <cle-privee.pem> <AAAA-MM-JJ> [AAAA-MM-JJ] [dossier] [site]",
  );
  process.exit(2);
}
const cle = createPrivateKey(readFileSync(cheminCle));
const JOUR = 86400_000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);

async function page(de, a, apres) {
  const horodatage = new Date().toISOString();
  const signature = sign(null, Buffer.from(`lecture-avis|${horodatage}`), cle).toString("base64");
  const url = new URL("/api/archive", site);
  url.searchParams.set("depuis", de);
  url.searchParams.set("jusqua", a);
  if (apres) url.searchParams.set("apres", apres);
  const res = await fetch(url, {
    headers: { "X-Avis-Horodatage": horodatage, "X-Avis-Signature": signature },
  });
  const texte = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} : ${texte}`);
  return JSON.parse(texte);
}

let total = 0;
for (let t = Date.parse(depuis); t <= Date.parse(jusqua); t += 31 * JOUR) {
  const de = iso(t);
  const a = iso(Math.min(t + 30 * JOUR, Date.parse(jusqua)));
  let apres = null;
  do {
    const r = await page(de, a, apres);
    for (const f of r.fichiers) {
      const chemin = join(dossier, f.chemin.replace(/^archives\//, ""));
      mkdirSync(dirname(chemin), { recursive: true });
      writeFileSync(chemin, JSON.stringify(f.contenu, null, 2));
      total++;
    }
    apres = r.suite;
  } while (apres);
}
console.log(`${total} fichier(s) écrit(s) dans ${dossier}/`);
