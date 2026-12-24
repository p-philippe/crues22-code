import assert from "node:assert/strict";
import test from "node:test";
import { bulletinText, formatDischarge, litersToM3s } from "./figures.ts";

test("débit Hub’Eau : litres par seconde vers m³/s", () => {
  assert.equal(litersToM3s(45), 0.045);
  assert.equal(litersToM3s(0), 0);
  assert.equal(litersToM3s(null), null);
  assert.equal(formatDischarge(0.045), "0,045 m³/s");
  assert.equal(formatDischarge(12.3), "12,3 m³/s");
});

test("bulletin : vert seulement si les tronçons ont été lus", () => {
  assert.equal(bulletinText([]), "Vigilance des tronçons non lue.");
  assert.equal(bulletinText([{ name: "BT14", level: -1 }]), "Vigilance des tronçons non lue.");
  assert.match(bulletinText([{ name: "Trieux - Leff - Gouët", level: 0 }]), /tous au vert/);
  assert.match(
    bulletinText([{ name: "Trieux - Leff - Gouët", level: 2 }]),
    /Vigilance orange — Trieux - Leff - Gouët/,
  );
});
