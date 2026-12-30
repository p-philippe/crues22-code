import assert from "node:assert/strict";
import test from "node:test";
import { contrast, rainHex, rampCss, readableOn, RAIN_STOPS } from "./colors.ts";

test("couleurs : bornes inchangées, couleur du palier atteinte à sa borne", () => {
  assert.equal(rainHex(1), "#7fb0e8");
  assert.equal(rainHex(8), "#2f6fd0");
  assert.equal(rainHex(20), "#1d3f8f");
  assert.equal(rainHex(40), "#d62828");
});

test("couleurs : bornées aux extrémités", () => {
  assert.equal(rainHex(0), "#d5dee6");
  assert.equal(rainHex(120), "#d62828");
  assert.equal(rainHex(Number.NaN), "#d5dee6");
});

test("couleurs : proportionnelles entre deux bornes", () => {
  // Deux valeurs d'un même ancien palier ne donnent plus la même couleur.
  assert.notEqual(rainHex(9), rainHex(19));
});

test("légende : dégradé aux repères régulièrement espacés", () => {
  const css = rampCss(RAIN_STOPS);
  assert.match(css, /^linear-gradient\(to right, #[0-9a-f]{6} 0\.0%/);
  assert.match(css, /#d62828 100\.0%\)$/);
});

test("boutons de jour : texte lisible (≥ 4,5:1) sur toute l'échelle de pluie", () => {
  for (let mm = 0; mm <= 60; mm += 0.1) {
    const { bg, fg } = readableOn(rainHex(mm));
    assert.ok(contrast(bg, fg) >= 4.5, `${mm.toFixed(1)} mm : ${bg} / ${fg}`);
  }
  // Fond inchangé quand le contraste suffit déjà.
  assert.deepEqual(readableOn("#1d3f8f"), { bg: "#1d3f8f", fg: "#ffffff" });
  assert.deepEqual(readableOn("#d5dee6"), { bg: "#d5dee6", fg: "#16212b" });
});
