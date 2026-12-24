#!/usr/bin/env node
/**
 * Tient le ticket GitHub de la sonde à partir du rapport de scripts/sonde.mjs.
 * Un ticket par sonde : « Sonde du site : anomalie » pour la légère (API,
 * pages, vigilance), « Sonde complète du site : anomalie » pour ce que seule la
 * complète vérifie (navigateur, marées). Ainsi une sonde légère sans erreur ne
 * referme pas un ticket qu'elle ne sait pas juger.
 *
 *   - statut « erreur » : ouvre le ticket, ou le complète quand la liste des
 *     contrôles en erreur change (pas de message répété toutes les 6 h pour
 *     une même panne) ;
 *   - sinon : referme le ticket ouvert, s'il y en a un.
 *
 *   node scripts/sonde-ticket.mjs rapport.json
 *
 * Variables : GITHUB_TOKEN, GITHUB_REPOSITORY (owner/dépôt), LIEN_PASSAGE
 * (adresse du passage GitHub Actions, facultative).
 */
import { readFileSync } from "node:fs";
import { bilan } from "./sonde-regles.mjs";

export const TITRES = {
  leger: "Sonde du site : anomalie",
  complet: "Sonde complète du site : anomalie",
};
const MARQUE = /<!-- empreinte: (.*?) -->/;

/** Statut et empreinte que juge le ticket de cette sonde (la complète : ses contrôles propres). */
export function aJuger(rapport) {
  const mode = rapport.mode === "complet" ? "complet" : "leger";
  const controles =
    mode === "complet" ? rapport.controles.filter((c) => c.complet) : rapport.controles;
  return { mode, titre: TITRES[mode], ...bilan(controles) };
}

/** Ce qu'il faut faire, sans rien envoyer : testé dans sonde.test.mjs. */
export function decision(rapport, ticket, derniereEmpreinte) {
  if (rapport.statut === "erreur") {
    if (!ticket) return "ouvrir";
    return derniereEmpreinte === rapport.empreinte ? "rien" : "completer";
  }
  return ticket ? "fermer" : "rien";
}

/** Empreinte la plus récente : dernier commentaire qui en porte une, sinon le corps du ticket. */
export function empreinteDe(ticket, commentaires) {
  for (const c of [...commentaires].reverse()) {
    const m = c.body?.match(MARQUE);
    if (m) return m[1];
  }
  return ticket?.body?.match(MARQUE)?.[1] ?? null;
}

async function main() {
  const [chemin] = process.argv.slice(2);
  const { GITHUB_TOKEN: jeton, GITHUB_REPOSITORY: depot, LIEN_PASSAGE: lien } = process.env;
  if (!chemin || !jeton || !depot) {
    console.error(
      "usage : GITHUB_TOKEN=… GITHUB_REPOSITORY=owner/depot node scripts/sonde-ticket.mjs rapport.json",
    );
    process.exit(2);
  }
  const rapport = JSON.parse(readFileSync(chemin, "utf8"));
  const { titre, statut, empreinte } = aJuger(rapport);
  const gh = async (methode, chemin, corps) => {
    const res = await fetch(`https://api.github.com/repos/${depot}${chemin}`, {
      method: methode,
      headers: {
        Authorization: `Bearer ${jeton}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: corps ? JSON.stringify(corps) : undefined,
    });
    if (!res.ok) throw new Error(`${methode} ${chemin} : HTTP ${res.status} ${await res.text()}`);
    return res.json();
  };

  const ouverts = await gh("GET", "/issues?state=open&per_page=100");
  const ticket = ouverts.find((i) => i.title === titre && !i.pull_request) ?? null;
  const commentaires = ticket
    ? await gh("GET", `/issues/${ticket.number}/comments?per_page=100`)
    : [];
  const action = decision({ statut, empreinte }, ticket, empreinteDe(ticket, commentaires));
  const pied = `${lien ? `\n\nPassage : ${lien}` : ""}\n\n<!-- empreinte: ${empreinte} -->`;

  if (action === "ouvrir") {
    const t = await gh("POST", "/issues", {
      title: titre,
      body:
        "La sonde a trouvé une anomalie sur le site. " +
        "Ce ticket se refermera seul quand tout sera revenu à la normale.\n\n" +
        rapport.rapport +
        pied,
    });
    console.log(`Ticket ouvert : #${t.number}`);
  } else if (action === "completer") {
    await gh("POST", `/issues/${ticket.number}/comments`, {
      body: "L'anomalie a changé.\n\n" + rapport.rapport + pied,
    });
    console.log(`Ticket #${ticket.number} complété.`);
  } else if (action === "fermer") {
    await gh("POST", `/issues/${ticket.number}/comments`, {
      body:
        `Tout est revenu à la normale (${statut}).\n\n` +
        rapport.rapport +
        (lien ? `\n\nPassage : ${lien}` : ""),
    });
    await gh("PATCH", `/issues/${ticket.number}`, { state: "closed", state_reason: "completed" });
    console.log(`Ticket #${ticket.number} refermé.`);
  } else {
    console.log(
      ticket ? `Ticket #${ticket.number} inchangé (même anomalie).` : "Aucun ticket à tenir.",
    );
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
