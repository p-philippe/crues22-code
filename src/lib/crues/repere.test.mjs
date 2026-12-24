import assert from "node:assert/strict";
import test from "node:test";
import { partRepere } from "./repere.ts";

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

test("hauteur attendue en pourcentage de s1, avec la crue correspondante", () => {
  const p = partRepere({ m: 0.43, auMoins: null, moinsDe: null }, ST);
  assert.equal(p.texte, "22 % de s1");
  assert.equal(p.ref, 1.98);
  assert.equal(p.crue, "Crue du 12/02/2026");
  assert.equal(p.sansS1, false);
  assert.equal(partRepere({ m: 2.1, auMoins: null, moinsDe: null }, ST).texte, "106 % de s1");
});

test("hors de la courbe connue : « plus de » ou « moins de », rien d'inventé", () => {
  assert.equal(
    partRepere({ m: null, auMoins: 2.5, moinsDe: null }, ST).texte,
    "plus de 126 % de s1",
  );
  assert.equal(
    partRepere({ m: null, auMoins: null, moinsDe: 0.1 }, ST).texte,
    "moins de 5 % de s1",
  );
  assert.equal(partRepere({ m: null, auMoins: null, moinsDe: null }, ST), null);
  assert.equal(partRepere(null, ST), null);
});

test("station sans s1 : le repère utilisé (s2) est nommé, s1 n'est pas comblé", () => {
  const p = partRepere(
    { m: 0.25, auMoins: null, moinsDe: null },
    { s1: null, s2: 2.12, s3: 2.17, floods: [] },
  );
  assert.equal(p.texte, "12 % de s2");
  assert.equal(p.sansS1, true);
  assert.equal(p.crue, null);
});
