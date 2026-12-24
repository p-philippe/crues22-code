/**
 * Non-régression du bulletin : rejoue la crue de février 2026 heure par heure
 * et compare à la référence versionnée (fevrier-2026/reference.json).
 *
 * Un écart n'est pas forcément une erreur : si le changement du bulletin est
 * voulu, relancer `npm run rejeu:reference` et relire le diff de la référence.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { calculer, FICHIERS, type Reference } from "./reference";

const CHAMPS = ["etat", "vigilance", "points", "surveiller", "titre", "text"] as const;

/** Première ligne qui diffère entre deux textes, pour un message lisible. */
function premiereLigne(a: string, b: string) {
  const la = a.split("\n");
  const lb = b.split("\n");
  const i = la.findIndex((l, k) => l !== lb[k]);
  const k = i < 0 ? la.length : i;
  return `ligne ${k + 1}\n      attendu : ${lb[k] ?? "(rien)"}\n      obtenu  : ${la[k] ?? "(rien)"}`;
}

test("rejeu de février 2026 : le bulletin heure par heure est celui de la référence", () => {
  const attendu = JSON.parse(readFileSync(FICHIERS.reference, "utf8")) as Reference;
  const obtenu = calculer();
  assert.deepEqual(obtenu.periode, attendu.periode, "période du rejeu changée");
  assert.deepEqual(obtenu.sources, attendu.sources, "sources du jeu de données changées");
  assert.equal(obtenu.frise.length, attendu.frise.length);

  const ecarts: string[] = [];
  obtenu.frise.forEach((o, i) => {
    const a = attendu.frise[i]!;
    for (const c of CHAMPS) {
      const vo = JSON.stringify(o[c]);
      const va = JSON.stringify(a[c]);
      if (vo === va) continue;
      ecarts.push(
        c === "text"
          ? `${a.at} texte, ${premiereLigne(o.text, a.text)}`
          : `${a.at} ${c} : attendu ${va}, obtenu ${vo}`,
      );
    }
  });
  if (ecarts.length) {
    const heures = new Set(ecarts.map((e) => e.slice(0, 24))).size;
    assert.fail(
      `Le bulletin rejoué diffère de la référence sur ${heures} heure(s) :\n  ` +
        ecarts.slice(0, 8).join("\n  ") +
        (ecarts.length > 8 ? `\n  … et ${ecarts.length - 8} autre(s) écart(s)` : "") +
        "\nSi le changement est voulu : npm run rejeu:reference, puis relire le diff de reference.json.",
    );
  }
});

test("rejeu de février 2026 : la crue est vue (repères de la référence)", () => {
  // Garde-fou indépendant de la référence : une référence régénérée à tort
  // (bulletin muet, sources perdues) ne doit pas passer inaperçue.
  const { frise } = calculer();
  const a = (iso: string) => frise.find((l) => l.at === new Date(iso).toISOString())!;
  // 12/02 et 19/02 à 00 h UTC : les deux pointes, Blavet à Plélauff et Sulon
  // à Ste-Tréphine au-dessus de S1.
  for (const iso of ["2026-02-12T00:00:00Z", "2026-02-19T00:00:00Z"]) {
    assert.equal(a(iso).etat, "vigilance", iso);
    assert.ok(a(iso).points.includes("s1-J540212001"), `${iso} : Blavet à Plélauff`);
    assert.ok(a(iso).points.includes("s1-J522401002"), `${iso} : Sulon à Ste-Tréphine`);
  }
  // Retour au calme à la fin de l'épisode.
  assert.equal(a("2026-02-21T00:00:00Z").etat, "calme");
  assert.ok(frise.filter((l) => l.etat !== "calme").length > 100, "le bulletin est resté muet");
});
