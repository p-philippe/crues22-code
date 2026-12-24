import { test } from "node:test";
import assert from "node:assert/strict";
import { appliquer } from "./sync-catalogue.mjs";

const st = (code) => ({ code, name: code, river: "R", predicted: false, s1: 1, s2: 2, s3: 3, lat: 48, lon: -3, floods: [], troncon: "BT14" });
const crue = (evenement, hauteur_m) => ({ evenement, hauteur_m });
const cat = {
  schema: "crues22-catalogue/1", releve_le: "2026-11-21",
  stations: [
    { code: "A", troncon: "BT15", seuils_m: { s1: null, s2: 2.12, s3: 2.17 }, seuils: { s1: null, s2: crue("Crue 2001", 2.12), s3: crue("Crue 2010", 2.17) } },
    { code: "B", troncon: null, seuils_m: { s1: 1.53, s2: 1.53, s3: 1.67 }, seuils: { s1: crue("Crue 2022", 1.53), s2: crue("Crue 2020", 1.53), s3: crue("Crue 2026", 1.67) } },
  ],
};

test("catalogue : seuils, crues et tronçon recopiés, reste conservé", () => {
  const [a, b] = appliquer([st("A"), st("B")], cat);
  assert.deepEqual([a.s1, a.s2, a.s3], [null, 2.12, 2.17]);
  assert.deepEqual(a.floods, [{ label: "Crue 2010", height: 2.17 }, { label: "Crue 2001", height: 2.12 }]);
  assert.equal(a.troncon, "BT15");
  assert.equal(a.name, "A");
  assert.equal(b.troncon, null);
  assert.equal(b.floods.length, 3);
});

test("catalogue : écarts bruyants", () => {
  assert.throws(() => appliquer([st("A"), st("B"), st("C")], cat), /C absente/);
  assert.throws(() => appliquer([st("A")], cat), /absentes du site : B/);
  assert.throws(() => appliquer([st("A")], { ...cat, schema: "x" }), /format inattendu/);
});
