import assert from "node:assert/strict";
import test from "node:test";
import { concordance, parseExtrema, portDeduit, PORTS_DEDUITS, PORTS_MAREE } from "./maree-ngf.ts";

const PAIMPOL = PORTS_MAREE.find((p) => p.id === "paimpol");

test("pleines et basses mers : heure UTC, hauteur au-dessus du zéro hydrographique et cote NGF", () => {
  const json = {
    site_id: "paimpol",
    timezone: "UTC",
    data: [
      { date: "2026-12-07", extrema: [{ type: "BM", time: "05:12", height: 1.43 }, { type: "PM", time: "11:20", height: 10.95, coef: 95 }] },
      { date: "2026-12-08", extrema: [{ type: "PM", time: "00:01", height: 10.5 }] },
    ],
  };
  const e = parseExtrema(json, PAIMPOL.zh);
  assert.deepEqual(e, [
    { k: "BM", t: "2026-12-07T05:12:00Z", h: 1.43, ngf: -4.22 },
    { k: "PM", t: "2026-12-07T11:20:00Z", h: 10.95, ngf: 5.3, coef: 95 },
    { k: "PM", t: "2026-12-08T00:01:00Z", h: 10.5, ngf: 4.85 },
  ]);
});

test("entrées illisibles ignorées, réponse d'une autre forme : liste vide", () => {
  assert.deepEqual(parseExtrema({ error: "invalid_api_key" }, -5), []);
  assert.deepEqual(parseExtrema(null, -5), []);
  const e = parseExtrema(
    {
      data: [
        { date: "07/12/2026", extrema: [{ type: "PM", time: "11:20", height: 10 }] },
        { date: "2026-12-07", extrema: [{ type: "XX", time: "11:20", height: 10 }, { type: "PM", time: "11h20", height: 10 }, { type: "PM", time: "11:20", height: 99 }, { type: "PM", time: "12:00", height: 9, coef: 300 }] },
      ],
    },
    -5,
  );
  assert.deepEqual(e, [{ k: "PM", t: "2026-12-07T12:00:00Z", h: 9, ngf: 4 }]);
});

test("cotes du Shom : pleine mer de vive-eau moyenne en m NGF dans l'ordre attendu (Perros 4,36 … Saint-Cast 5,84)", () => {
  const ngf = Object.fromEntries(PORTS_MAREE.map((p) => [p.id, +(p.pmve + p.zh).toFixed(2)]));
  assert.deepEqual(ngf, { paimpol: 5.3, perros: 4.36, erquy: 5.57, "saint-cast": 5.84, legue: 5.55 });
});

test("Lézardrieux déduit de Paimpol : niveau moyen et vive-eau moyenne conservés", () => {
  const lz = PORTS_DEDUITS[0];
  assert.equal(concordance(PAIMPOL.nm, PAIMPOL, lz), lz.nm);
  assert.ok(Math.abs(concordance(PAIMPOL.pmve, PAIMPOL, lz) - lz.pmve) < 1e-9);
  const [pm] = portDeduit([{ k: "PM", t: "2026-12-07T11:20:00Z", h: 10.95, ngf: 5.3, coef: 95 }], PAIMPOL, lz);
  assert.deepEqual(pm, { k: "PM", t: "2026-12-07T11:20:00Z", h: 10.55, ngf: 5.08, coef: 95 });
});
