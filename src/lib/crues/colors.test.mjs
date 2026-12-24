import assert from "node:assert/strict";
import test from "node:test";
import { contrast, rainHex, rampCss, readableOn, SOIL_STOPS, soilHex } from "./colors.ts";

test("couleurs : bornes inchangées, couleur du palier atteinte à sa borne", () => {
  assert.equal(soilHex(40), "#8cc084");
  assert.equal(soilHex(60), "#e9b800");
  assert.equal(soilHex(75), "#ee7d1f");
  assert.equal(soilHex(90), "#d62828");
  assert.equal(rainHex(1), "#7fb0e8");
  assert.equal(rainHex(8), "#2f6fd0");
  assert.equal(rainHex(20), "#1d3f8f");
  assert.equal(rainHex(40), "#d62828");
});

test("couleurs : bornées aux extrémités", () => {
  assert.equal(soilHex(0), "#c9b38a");
  assert.equal(soilHex(100), "#d62828");
  assert.equal(rainHex(0), "#d5dee6");
  assert.equal(rainHex(120), "#d62828");
  assert.equal(rainHex(Number.NaN), "#d5dee6");
});

test("couleurs : proportionnelles entre deux bornes", () => {
  // Milieu de 60 (#e9b800) et 75 (#ee7d1f) : composante par composante.
  assert.equal(soilHex(67.5), "#ec9b10");
  // Deux valeurs d'un même ancien palier ne donnent plus la même couleur.
  assert.notEqual(rainHex(9), rainHex(19));
  assert.notEqual(soilHex(76), soilHex(89));
});

test("légende : dégradé aux repères régulièrement espacés", () => {
  assert.equal(
    rampCss(SOIL_STOPS),
    "linear-gradient(to right, #c9b38a 0.0%, #8cc084 25.0%, #e9b800 50.0%, #ee7d1f 75.0%, #d62828 100.0%)",
  );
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
