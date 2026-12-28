import assert from "node:assert/strict";
import test from "node:test";
import { derniereMesure, pluieAncienne, pluieMesureePack } from "./pluie-mesuree.ts";

const poste = (o = {}) => ({
  poste: "Kerpert",
  jusqu_a: "2026-12-25T16:00:00Z",
  derniere_heure_mm: 1.2,
  dernieres_6h: { mm: 4 },
  dernieres_24h: { mm: 12.4 },
  ...o,
});
const reponse = (postes, etat = { lue_le: "2026-12-25T16:44:17Z" }) => ({
  secteurs: [{ id: "guingamp", pluie_mesuree: postes }],
  pluie_mesuree: etat,
});

test("pluie mesurée : cumuls de chaque pluviomètre, par zone", () => {
  assert.deepEqual(pluieMesureePack(reponse([poste()])), {
    lu: true,
    luLe: "2026-12-25T16:44:17Z",
    secteurs: {
      guingamp: [
        {
          nom: "Kerpert",
          at: "2026-12-25T16:00:00Z",
          h1: 1.2,
          h6: { mm: 4, minimum: false },
          h24: { mm: 12.4, minimum: false },
        },
      ],
    },
  });
});

test("pluie mesurée : des heures manquantes font du cumul un minimum", () => {
  const p = pluieMesureePack(reponse([poste({ dernieres_24h: { mm: 9, heures_manquantes: 3 } })]));
  assert.deepEqual(p.secteurs.guingamp[0].h24, { mm: 9, minimum: true });
});

test("pluie mesurée : un poste muet reste sans valeur, jamais à zéro", () => {
  const p = pluieMesureePack(reponse([poste(), { poste: "Lanleff", etat: "aucune mesure reçue" }]));
  assert.deepEqual(p.secteurs.guingamp[1], { nom: "Lanleff", at: null, h1: null, h6: null, h24: null });
});

test("pluie mesurée : lecture en échec dite, pas remplacée par une liste vide", () => {
  assert.throws(() => pluieMesureePack({ secteurs: [], pluie_mesuree: { etat: "indisponible", erreur: "HTTP 503" } }), /HTTP 503/);
  assert.throws(() => pluieMesureePack({ secteurs: [] }), /absente/);
  assert.throws(() => pluieMesureePack(null), /absente/);
  assert.throws(() => pluieMesureePack(reponse([{ poste: "Lanleff", etat: "aucune mesure reçue" }])), /aucun pluviomètre/);
});

test("pluie mesurée : ancienne après 3 h, à l'heure de l'affichage", () => {
  const p = { nom: "Kerpert", at: "2026-12-25T16:00:00Z", h1: 0, h6: null, h24: null };
  assert.equal(pluieAncienne(p, Date.parse("2026-12-25T18:59:00Z")), false);
  assert.equal(pluieAncienne(p, Date.parse("2026-12-25T19:01:00Z")), true);
  assert.equal(pluieAncienne({ ...p, at: null }), false);
});

test("pluie mesurée : dernière mesure du secteur", () => {
  const p = (at) => ({ nom: "x", at, h1: null, h6: null, h24: null });
  assert.equal(derniereMesure([p(null), p("2026-12-25T15:00:00Z"), p("2026-12-25T16:00:00Z")]), "2026-12-25T16:00:00Z");
  assert.equal(derniereMesure([p(null)]), null);
});
