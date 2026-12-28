import test from "node:test";
import assert from "node:assert/strict";
import { shomSurges, surgeNear } from "./surge.ts";

const marees = (pms) => ({ ports: [{ id: "perros", pleines_mers_a_venir: pms }] });

test("surcotes du Shom : seules les valeurs du Shom sont gardées", () => {
  assert.deepEqual(
    shomSurges(marees([
      { a: "2026-12-25T18:35:00Z", surcote_cm: -6, surcote_source: "shom" },
      { a: "2026-12-26T06:53:00Z", surcote_cm: -14, surcote_source: "pression" },
      { a: "2026-12-26T19:22:00Z", surcote_cm: null, surcote_source: null },
      { a: "hier", surcote_cm: 3, surcote_source: "shom" },
      null,
    ])),
    [{ t: "2026-12-25T18:35:00Z", cm: -6, lieu: "Saint-Quay-Portrieux" }],
  );
  // Ancienne version du connecteur, panne ou autre forme : rien, la pression sert.
  for (const x of [null, {}, { ports: [] }, marees([{ a: "2026-12-25T18:35:00Z", surcote_barometrique_cm: 20 }])]) assert.deepEqual(shomSurges(x), []);
});

test("surcotes du Shom : le modèle au port et Saint-Quay-Portrieux sont gardés, chacun avec son origine", () => {
  assert.deepEqual(
    shomSurges(marees([
      { a: "2026-12-25T18:35:00Z", surcote_cm: -7, surcote_source: "shom_modele", modele_shom: { surcote_cm: -7, niveau_total_m: 3.8 } },
      { a: "2026-12-26T06:53:00Z", surcote_cm: -3, surcote_source: "shom" },
      { a: "2026-12-26T19:22:00Z", surcote_cm: -13, surcote_source: "pression" },
    ])),
    [
      { t: "2026-12-25T18:35:00Z", cm: -7, lieu: "modèle au plus près du port" },
      { t: "2026-12-26T06:53:00Z", cm: -3, lieu: "Saint-Quay-Portrieux" },
    ],
  );
});

test("surcote rattachée à la pleine mer la plus proche, à une heure au plus", () => {
  const s = [{ t: "2026-12-25T18:35:00Z", cm: -6 }, { t: "2026-12-26T06:53:00Z", cm: 0 }];
  assert.equal(surgeNear(s, "2026-12-25T18:45:00Z")?.cm, -6);
  assert.equal(surgeNear(s, "2026-12-26T06:50:00Z")?.cm, 0, "zéro est une valeur lue");
  assert.equal(surgeNear(s, "2026-12-25T20:00:00Z"), null);
  assert.equal(surgeNear(null, "2026-12-25T18:45:00Z"), null);
});
