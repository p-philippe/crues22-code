import assert from "node:assert/strict";
import test from "node:test";
import { courbeDisponible, parseModel, previsionExperimentale } from "./prevision-experimentale.ts";

const reponse = {
  calcule_le: "2026-12-27T10:00:00Z",
  lecture: "Prévision EXPÉRIMENTALE…",
  stations: [
    {
      code: "J802231003",
      nom: "Hémonstoir",
      etat: "prevision",
      emission: "2026-12-27T09:00Z",
      hauteur_depart_m: 1.2,
      plus_haute: {
        centrale: { date: "2026-12-28T03:00Z", m: 1.6 },
        haute: { date: "2026-12-28T05:00Z", m: 1.9 },
      },
      points: [
        { date: "2026-12-27T10:00Z", basse: 1.18, centrale: 1.21, haute: 1.25 },
        { date: "2026-12-27T11:00Z", basse: null, centrale: 1.22, haute: 1.3 },
        { date: "2026-12-27T12:00Z", basse: 1.4, centrale: 1.23, haute: 1.3 },
        { date: "2026-12-27T13:00Z", basse: 1.2, centrale: 1.24, haute: 99 },
      ],
    },
    {
      code: "J061161001",
      nom: "St-Jouan",
      etat: "hauteur_ancienne",
      motif: "Dernière hauteur vieille de plus de 6 h.",
    },
    { nom: "sans code" },
  ],
};

test("lecture : points valides seulement, sommets, motif", () => {
  const p = parseModel(reponse);
  assert.equal(p.lu, true);
  assert.equal(p.calculeLe, "2026-12-27T10:00:00Z");
  assert.deepEqual(Object.keys(p.stations), ["J802231003", "J061161001"]);
  const h = p.stations.J802231003;
  assert.deepEqual(h.points, [{ t: "2026-12-27T10:00Z", moy: 1.21, min: 1.18, max: 1.25 }]);
  assert.equal(h.plusHaute.haute.m, 1.9);
  assert.equal(h.depart, 1.2);
  assert.equal(p.stations.J061161001.motif, "Dernière hauteur vieille de plus de 6 h.");
  assert.equal(courbeDisponible(h), true);
  assert.equal(courbeDisponible(p.stations.J061161001), false);
  assert.deepEqual(parseModel({}).stations, {});
});

test("jamais à la place d'une prévision Vigicrues", () => {
  const p = parseModel(reponse);
  const st = { code: "J802231003", predicted: false };
  assert.equal(previsionExperimentale(st, false, p)?.nom, "Hémonstoir");
  assert.equal(previsionExperimentale(st, true, p), undefined); // Vigicrues publie en ce moment
  assert.equal(previsionExperimentale({ ...st, predicted: true }, false, p), undefined); // station prévue par Vigicrues
  assert.equal(previsionExperimentale(st, false, null), undefined);
});
