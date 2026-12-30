import assert from "node:assert/strict";
import test from "node:test";
import { currentBulletinSlot, nouvellePrevisionAttendue } from "./time.ts";

test("créneau de bulletin en vigueur, heure de Paris", () => {
  assert.equal(currentBulletinSlot(new Date("2026-09-27T03:00:00Z")), "16:30");
  assert.equal(currentBulletinSlot(new Date("2026-09-27T04:30:00Z")), "06:30");
  assert.equal(currentBulletinSlot(new Date("2026-09-27T11:03:00Z")), "06:30");
  assert.equal(currentBulletinSlot(new Date("2026-09-27T14:30:00Z")), "16:30");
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
