#!/usr/bin/env node
/**
 * Lit les avis des visiteurs (synthèse hebdomadaire), sans mot de passe
 * partagé : la requête est signée avec la clé PRIVÉE de lecture (Ed25519),
 * le site la vérifie avec la clé publique écrite dans avis.server.ts.
 *
 *   node scripts/lire-avis.mjs <cle-privee.pem> [depuis AAAA-MM-JJ] [site]
 *
 * Affiche le JSON renvoyé par /api/avis ({ depuis, nombre, avis }).
 * La clé privée n'est jamais dans le dépôt.
 */
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";

const [cheminCle, depuis, site = "https://crues22.vercel.app"] = process.argv.slice(2);
if (!cheminCle) {
  console.error("usage : node scripts/lire-avis.mjs <cle-privee.pem> [AAAA-MM-JJ] [site]");
  process.exit(2);
}
const cle = createPrivateKey(readFileSync(cheminCle));
const horodatage = new Date().toISOString();
const signature = sign(null, Buffer.from(`lecture-avis|${horodatage}`), cle).toString("base64");
const url = new URL("/api/avis", site);
if (depuis) url.searchParams.set("depuis", depuis);
const res = await fetch(url, {
  headers: { "X-Avis-Horodatage": horodatage, "X-Avis-Signature": signature },
});
const texte = await res.text();
if (!res.ok) {
  console.error(`HTTP ${res.status} : ${texte}`);
  process.exit(1);
}
console.log(texte);
