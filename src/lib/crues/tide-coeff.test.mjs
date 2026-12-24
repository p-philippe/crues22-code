import assert from "node:assert/strict";
import test from "node:test";
import { apiMareeDays, attachCoefficients, CALAGE_PERROS, coeffNear, parseApiMaree, recaler } from "./tide-coeff.ts";

const ev = (kind, t, h) => ({ kind, t, h });

// Réponse réelle d'api-maree.fr (Perros-Guirec, 30/11–02/12/2026), source abrégée.
const REPONSE = {
  site_id: "perros-guirec",
  timezone: "Europe/Paris",
  unit: "coefficient",
  source: { producer: "IFREMER", license: "CC BY 4.0" },
  data: [
    { date: "2026-11-30", coefs: [66, 61] },
    { date: "2026-12-01", coefs: [57] },
    { date: "2026-12-02", coefs: [55, 53] },
  ],
};

test("api-maree.fr : coefficients du jour lus tels quels", () => {
  assert.deepEqual(parseApiMaree(REPONSE), REPONSE.data);
});

test("api-maree.fr : réponse d'erreur ou valeurs hors bornes ⇒ aucun coefficient", () => {
  assert.deepEqual(parseApiMaree({ error: "invalid_api_key" }), []);
  assert.deepEqual(parseApiMaree({ data: [{ date: "2026-11-30", coefs: [6.6] }] }), []);
  assert.deepEqual(parseApiMaree(null), []);
});

test("coefficients rattachés aux pleines mers du même jour, dans l'ordre ; nombre différent ⇒ jour non rattaché", () => {
  const pms = [
    { t: "2026-11-30T09:31:00Z" }, // 10:31 Paris
    { t: "2026-11-30T22:16:00Z" }, // 23:16
    { t: "2026-12-01T10:39:00Z" }, // 11:39
    { t: "2026-12-01T23:21:00Z" }, // 00:21 le 2
    // le 2 : une seule pleine mer affichée pour deux coefficients ⇒ non rattaché
  ];
  assert.deepEqual(attachCoefficients(parseApiMaree(REPONSE), pms), [
    { t: "2026-11-30T09:31:00Z", coeff: 66 },
    { t: "2026-11-30T22:16:00Z", coeff: 61 },
    { t: "2026-12-01T10:39:00Z", coeff: 57 },
  ]);
});

test("jours : matin, après-midi et maximum lus, n.d. pour un jour absent", () => {
  const days = apiMareeDays(parseApiMaree(REPONSE), ["2026-11-30", "2026-12-01", "2026-12-09"]);
  assert.deepEqual(days, [
    { date: "2026-11-30", am: 66, pm: 61, max: 66 },
    { date: "2026-12-01", am: 57, pm: null, max: 57 },
    { date: "2026-12-09", am: null, pm: null, max: null },
  ]);
});

test("coefficient d'une pleine mer affichée : pleine mer lue la plus proche, à 3 h au plus", () => {
  const highs = [
    { t: "2026-11-30T09:31:00Z", coeff: 66 },
    { t: "2026-11-30T22:13:00Z", coeff: 62 },
  ];
  assert.equal(coeffNear(highs, "2026-11-30T22:16:00Z"), 62);
  assert.equal(coeffNear(highs, "2026-11-30T16:00:00Z"), null);
  assert.equal(coeffNear([], "2026-11-30T22:16:00Z"), null);
});

test("recalage : heures retardées de l'avance du modèle, hauteur en cote marine", () => {
  const [e] = recaler([ev("PM", "2026-11-30T21:37:00.000Z", 2.07)], CALAGE_PERROS);
  assert.equal(e.t, "2026-11-30T22:16:00.000Z");
  assert.equal(e.h, 8.07);
});
