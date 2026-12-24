import assert from "node:assert/strict";
import test from "node:test";
import { currentBulletinSlot, localHoursBetween, nouvellePrevisionAttendue, soilsCurrent } from "./time.ts";

test("créneau de bulletin en vigueur, heure de Paris", () => {
  assert.equal(currentBulletinSlot(new Date("2026-09-27T03:00:00Z")), "16:30");
  assert.equal(currentBulletinSlot(new Date("2026-09-27T04:30:00Z")), "06:30");
  assert.equal(currentBulletinSlot(new Date("2026-09-27T11:03:00Z")), "06:30");
  assert.equal(currentBulletinSlot(new Date("2026-09-27T14:30:00Z")), "16:30");
});

test("sols : une valeur de la veille n'est pas montrée comme actuelle (passage du 1er déc.)", () => {
  assert.equal(localHoursBetween("2026-11-30T21:00", "2026-12-01T07:00"), 10);
  // Valeur de 21h00 la veille, lue à 07h39 : écartée.
  assert.equal(soilsCurrent([{ at: "2026-11-30T21:00" }], "2026-12-01T07:00"), false);
  // Valeur de l'heure ou de 3 h avant : gardée.
  assert.equal(soilsCurrent([{ at: "2026-12-01T21:00" }, { at: "2026-12-01T18:00" }], "2026-12-01T21:00"), true);
  // Une zone sans heure, ou aucune zone : pas « à jour ».
  assert.equal(soilsCurrent([{ at: "2026-12-01T21:00" }, { at: null }], "2026-12-01T21:00"), false);
  assert.equal(soilsCurrent([], "2026-12-01T21:00"), false);
});

test("prévision 48 h : relue souvent dès le calcul du matin, tant que c'est celle de la veille", () => {
  const vieille = "2026-12-21";
  // 22/12/2026 : calcul en ligne à 07:12 UTC, prévision de la veille encore servie à 07:30.
  assert.equal(nouvellePrevisionAttendue(vieille, new Date("2026-12-22T07:12:00Z")), true);
  assert.equal(nouvellePrevisionAttendue("2026-12-22", new Date("2026-12-22T07:30:00Z")), false);
  // La nuit, aucune nouvelle prévision n'est à attendre.
  assert.equal(nouvellePrevisionAttendue(vieille, new Date("2026-12-22T03:00:00Z")), false);
  assert.equal(nouvellePrevisionAttendue(vieille, new Date("2026-12-21T23:30:00Z")), false);
});
