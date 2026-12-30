import test from "node:test";
import assert from "node:assert/strict";
import type { CarteMeteo, CommuneMeteo } from "./meteo-carte";
import {
  choixParDefaut,
  couleur,
  dernier,
  mot,
  rangTranche,
  reperes,
  resume,
  retardJours,
  solsSecteurs,
  verifierSols,
  autreCarre,
  rangTexte,
  CLASSES,
  SANS_VALEUR,
  type SolsCommunes,
} from "./sols-carte";

const communes: CommuneMeteo[] = [
  { c: "22001", n: "Allineuc", p: [48.3, -2.9] },
  { c: "22278", n: "Saint-Brieuc", p: [48.51, -2.77] },
  { c: "22113", n: "Lannion", p: [48.73, -3.46] },
];
const jours = Array.from({ length: 30 }, (_, k) => new Date(Date.UTC(2026, 10, 29 + k)).toISOString().slice(0, 10));

function sols(swi: Array<Array<number | null>>): SolsCommunes {
  return {
    lu_le: "2026-12-29T09:05:00Z",
    publie_le: "2026-12-29T08:03:21Z",
    jusqua: jours.at(-1) as string,
    source: "Météo-France SIM2",
    jours,
    carres: swi.map((_, i) => [i, i, 48, -3]),
    swi,
    pluie: swi.map(() => jours.map(() => 1)),
    // Allineuc et Saint-Brieuc dans le même carré.
    communes: { "22001": 0, "22278": 0, "22113": 1 },
  };
}

function carte(parJour: Array<Array<number | null>>): CarteMeteo {
  return {
    source: "open-meteo",
    luLe: "2026-12-29T16:05:00Z",
    jours: ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"],
    heures: [],
    pointDe: { "22001": 0, "22278": 0, "22113": 1 },
    points: [],
    pluie: [],
    parJour,
    vent: null,
  };
}

test("tranches : bornes vers le haut, 1 = plein, gris sans valeur", () => {
  assert.equal(mot(0.49), "sec");
  assert.equal(mot(0.5), "assez sec");
  assert.equal(mot(0.95), "très humide");
  assert.equal(mot(1), "plein");
  assert.equal(mot(1.1), "gorgé d’eau");
  assert.equal(rangTranche(-0.1), 0);
  assert.equal(rangTranche(1.44), CLASSES.length - 1);
  assert.equal(couleur(null), SANS_VALEUR);
  assert.equal(mot(null), "non lu");
});

test("lecture : commune sans carré refusée, choix des jours", () => {
  const s = sols([jours.map(() => 0.9), jours.map(() => 1.05)]);
  assert.equal(verifierSols(s, communes), s);
  assert.throws(() => verifierSols({ ...s, communes: { "22001": 0 } }, communes), /2 commune/);
  assert.throws(() => verifierSols({ ...s, swi: [] }, communes), /format inattendu/);
  assert.deepEqual(choixParDefaut(s), [1, 22, 29]);
  assert.deepEqual(choixParDefaut({ ...s, jours: jours.slice(0, 5) }), [4]);
});

test("résumé : communes par tranche, sol plein compté, valeur absente à part", () => {
  const s = sols([jours.map(() => 0.9), jours.map((_, k) => (k === 29 ? null : 1.05))]);
  const r = resume(s, communes, 29);
  assert.equal(r?.parTranche[3], 2);
  assert.equal(r?.sansValeur, 1);
  assert.equal(r?.pleines, 0);
  assert.equal(resume(s, communes, 28)?.pleines, 1);
  // Dernier jour absent : le dernier publié pour ce carré, avec son jour.
  assert.deepEqual(dernier(s, "22113"), { k: 28, v: 1.05 });
});

test("repère : sol plein et au moins 15 mm en un jour d’ici après-demain", () => {
  const s = sols([jours.map(() => 0.99), jours.map(() => 1.02)]);
  // Point 0 (sol 0,99) : 30 mm demain, pas repéré ; point 1 (sol 1,02) : 16 mm après-demain.
  const r = reperes(s, carte([[2, 30, 0, 0], [3, 4, 16, 40]]), communes);
  assert.deepEqual(r, [{ c: "22113", n: "Lannion", swi: 1.02, jour: "2026-12-31", k: 2, mm: 16 }]);
  // 40 mm le quatrième jour : hors des 3 jours regardés.
  assert.deepEqual(reperes(s, carte([[0, 0, 0, 0], [3, 4, 14.9, 40]]), communes), []);
  // Journée non lue : ni comptée sèche, ni repérée.
  assert.deepEqual(reperes(s, carte([[0, 0, 0, 0], [null, null, null, null]]), communes), []);
});

test("retard : jours entre le dernier jour publié et aujourd’hui", () => {
  assert.equal(retardJours("2026-12-28", "2026-12-29"), 1);
  assert.equal(retardJours("2026-12-24", "2026-12-29"), 5);
});

test("saison (Eau 22) : rang en mots, carré voisin repéré par la moyenne sur 30 jours", () => {
  assert.equal(rangTexte("bas"), "plus sec que 7 années sur 10 à cette saison");
  assert.equal(rangTexte("normal"), "habituel pour la saison");
  const s = sols([jours.map(() => 0.8), jours.map(() => 1)]);
  assert.equal(autreCarre(s, "22001", { valeur: 0.8, normale: 0.9, rang: "normal" }), false);
  assert.equal(autreCarre(s, "22001", { valeur: 0.85, normale: 0.9, rang: "normal" }), true);
  // Série incomplète : pas de comparaison.
  const t = sols([jours.map((_, k) => (k < 5 ? null : 0.8)), jours.map(() => 1)]);
  assert.equal(autreCarre(t, "22001", { valeur: 0.5, normale: 0.9, rang: "bas" }), false);
});

test("secteurs : dernier indice à la ville, plus rien au-delà de 7 jours", () => {
  const s = { ...sols([jours.map((_, k) => (k === 29 ? null : 1.02)), jours.map(() => 0.9)]) };
  s.communes = { ...s.communes, "22070": 0, "22136": 0, "22050": 1 };
  const par = (j: string) => Object.fromEntries(solsSecteurs(s, j).map((x) => [x.id, x]));
  assert.deepEqual(par("2026-12-29")["st-brieuc"], { id: "st-brieuc", v: 1.02, jour: jours[28] });
  assert.equal(par("2026-12-29").dinan.v, 0.9);
  assert.deepEqual(par("2027-01-10").dinan, { id: "dinan", v: null, jour: jours[29] });
});
