import assert from "node:assert/strict";
import test from "node:test";
import { courbeDisponible, etatPrevision, parseModel, previsionExperimentale } from "./prevision-experimentale.ts";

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
  const suivie = { ...st, predicted: true };
  const now = Date.parse("2026-12-27T09:30:00Z");
  const point = [{ t: "2026-12-28T00:00:00Z", moy: 1, min: 0.9, max: 1.1 }];
  const rien = { lu: true, published: 0, stations: {} };
  const publie = { lu: true, published: 1, stations: { J802231003: { points: point } } };
  assert.equal(previsionExperimentale(st, rien, p, now)?.nom, "Hémonstoir");
  assert.equal(previsionExperimentale(st, publie, p, now), undefined); // Vigicrues publie en ce moment
  assert.equal(previsionExperimentale(suivie, publie, p, now), undefined);
  assert.equal(previsionExperimentale(suivie, rien, p, now)?.nom, "Hémonstoir"); // Vigicrues muet
  assert.equal(previsionExperimentale(suivie, null, p, now), undefined); // Vigicrues pas encore lu
  assert.equal(previsionExperimentale(suivie, { ...rien, lu: false }, p, now), undefined);
  assert.equal(previsionExperimentale(suivie, { ...rien, nonLues: [st.code] }, p, now), undefined);
  assert.equal(previsionExperimentale(st, rien, null, now), undefined);
  assert.equal(etatPrevision(suivie, rien, p, now), "site");
  assert.equal(etatPrevision(suivie, publie, p, now), "vigicrues");
});

test("carte : qui prévoit la station, et jamais une prévision périmée comme à jour", () => {
  const site = parseModel(reponse);
  const avant = Date.parse("2026-12-27T09:30:00Z");
  const apres = Date.parse("2026-12-29T00:00:00Z");
  const libre = { code: "J802231003", predicted: false };
  const prevue = { code: "J223301001", predicted: true };
  const vigi = (points, extra = {}) => ({
    lu: true,
    published: points.length ? 1 : 0,
    stations: points.length ? { J223301001: { points } } : {},
    ...extra,
  });
  const point = [{ t: "2026-12-28T00:00:00Z", moy: 1, min: 0.9, max: 1.1 }];
  assert.equal(etatPrevision(prevue, vigi(point), site, avant), "vigicrues");
  assert.equal(etatPrevision(prevue, vigi(point), site, apres), "aucune");
  assert.equal(etatPrevision(prevue, vigi([]), site, avant), "aucune");
  assert.equal(etatPrevision(prevue, vigi([], { nonLues: ["J223301001"] }), site, avant), "non_lue");
  assert.equal(etatPrevision(prevue, null, site, avant), "lecture");
  assert.equal(etatPrevision(libre, vigi([]), site, avant), "site");
  assert.equal(etatPrevision(libre, vigi([]), site, apres), "aucune");
  assert.equal(etatPrevision(libre, vigi([]), { lu: false, stations: {} }, avant), "non_lue");
  assert.equal(etatPrevision({ code: "J061161001", predicted: false }, vigi([]), site, avant), "aucune");
});
