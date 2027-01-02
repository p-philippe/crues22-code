import assert from "node:assert/strict";
import test from "node:test";
import { ecartCrue, nomCrue, partRepere } from "./repere.ts";

const ST = {
  s1: 1.98,
  s2: 2.44,
  s3: 2.6,
  floods: [
    { label: "Crue du 28/02/2010", height: 2.6 },
    { label: "Crue du 16/01/2008", height: 2.44 },
    { label: "Crue du 12/02/2026", height: 1.98 },
  ],
};

test("hauteur attendue en pourcentage de la plus basse crue, avec la crue correspondante", () => {
  const p = partRepere({ m: 0.43, auMoins: null, moinsDe: null }, ST);
  assert.equal(p.texte, "22 % de la crue de 2026");
  assert.equal(p.ref, 1.98);
  assert.equal(p.crue, "Crue du 12/02/2026");
  assert.equal(p.sansS1, false);
  assert.equal(partRepere({ m: 2.1, auMoins: null, moinsDe: null }, ST).texte, "106 % de la crue de 2026");
});

test("hors de la courbe connue : « plus de » ou « moins de », rien d'inventé", () => {
  assert.equal(
    partRepere({ m: null, auMoins: 2.5, moinsDe: null }, ST).texte,
    "plus de 126 % de la crue de 2026",
  );
  assert.equal(
    partRepere({ m: null, auMoins: null, moinsDe: 0.1 }, ST).texte,
    "moins de 5 % de la crue de 2026",
  );
  assert.equal(partRepere({ m: null, auMoins: null, moinsDe: null }, ST), null);
  assert.equal(partRepere(null, ST), null);
});

test("station sans s1 : le repère utilisé (s2) est nommé, s1 n'est pas comblé", () => {
  const p = partRepere(
    { m: 0.25, auMoins: null, moinsDe: null },
    { s1: null, s2: 2.12, s3: 2.17, floods: [] },
  );
  assert.equal(p.texte, "12 % d’une crue connue");
  assert.equal(p.sansS1, true);
  assert.equal(p.crue, null);
});

test("écart en mots à la plus basse crue connue", () => {
  assert.equal(ecartCrue(1.52, ST), "46 cm sous la crue de 2026");
  assert.equal(ecartCrue(2.1, ST), "12 cm au-dessus de la crue de 2026");
  assert.equal(ecartCrue(1.979, ST), "au niveau de la crue de 2026");
  assert.equal(ecartCrue(0.4, ST), "1,58 m sous la crue de 2026");
  assert.equal(nomCrue("Crues du 28/12/1999 et du 09/02/2001"), "la crue de 2001");
  assert.equal(nomCrue(null), "une crue connue");
});
