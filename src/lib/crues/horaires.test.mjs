import assert from "node:assert/strict";
import test from "node:test";
import { prochainBulletin, prochainePrevision, quandParis, relecturePrevision } from "./horaires.ts";

const d = (s) => new Date(s);

test("quand : aujourd'hui, demain ou la date, à l'heure de Paris", () => {
  const now = d("2026-12-23T06:25:00Z");
  assert.equal(quandParis(d("2026-12-23T09:00:00Z"), now), "aujourd’hui à 10:00");
  assert.equal(quandParis(d("2026-12-24T07:15:00Z"), now, "vers"), "demain vers 08:15");
  assert.equal(quandParis(d("2026-12-25T09:00:00Z"), now), "le 25 déc. à 10:00");
  assert.equal(quandParis(d("2026-12-22T09:00:00Z"), now), "le 22 déc. à 10:00");
  // 23:30 UTC : déjà le lendemain à Paris.
  assert.equal(quandParis(d("2026-12-24T07:15:00Z"), d("2026-12-23T23:30:00Z")), "aujourd’hui à 08:15");
  // Fin de mois, et nuit du passage à l'heure d'hiver.
  assert.equal(quandParis(d("2027-01-01T09:00:00Z"), d("2026-12-31T12:00:00Z")), "demain à 10:00");
  assert.equal(quandParis(d("2026-10-25T09:00:00Z"), d("2026-10-24T21:00:00Z")), "demain à 10:00");
});

test("bulletin Vigicrues : heure limite annoncée, jamais inventée", () => {
  const v = { bulletinAt: "2026-12-22T14:57:00Z", bulletinNextAt: "2026-12-23T09:00:00Z" };
  assert.equal(
    prochainBulletin(v, d("2026-12-23T06:25:00Z")),
    "Prochain bulletin : aujourd’hui à 10h00 au plus tard",
  );
  assert.equal(
    prochainBulletin(v, d("2026-12-23T09:10:00Z")),
    "Nouveau bulletin attendu, prévu aujourd’hui à 10h00",
  );
  // Nouveau bulletin déjà lu, page du SPC encore en cache : l'ancienne échéance ne dit plus rien.
  assert.equal(prochainBulletin({ ...v, bulletinAt: "2026-12-23T09:02:00Z" }, d("2026-12-23T09:10:00Z")), null);
  assert.equal(prochainBulletin({ bulletinAt: v.bulletinAt, bulletinNextAt: null }), null);
  // Valeurs gardées par le navigateur avant l'ajout du champ.
  assert.equal(prochainBulletin({ bulletinAt: v.bulletinAt }), null);
});

test("prévision 48 h : prochaine mise en ligne, retard dit", () => {
  assert.equal(
    prochainePrevision("2026-12-22", d("2026-12-23T06:25:00Z")),
    "Prochaine prévision : aujourd’hui vers 08:15",
  );
  assert.equal(
    prochainePrevision("2026-12-23", d("2026-12-23T08:00:00Z")),
    "Prochaine prévision : demain vers 08:15",
  );
  assert.match(prochainePrevision("2026-12-22", d("2026-12-23T07:40:00Z")), /attendue depuis 08:15/);
  // Heure d'été : une heure plus tard à Paris.
  assert.match(prochainePrevision("2026-07-01", d("2026-07-01T10:00:00Z")), /demain vers 09:15/);
});

test("prévision 48 h : relecture dans 30 min, avancée à la mise en ligne, puis toutes les 5 min", () => {
  const min = (e, t) => (relecturePrevision(e, d(t)) - Date.parse(t)) / 60_000;
  assert.equal(min("2026-12-23", "2026-12-23T12:00:00Z"), 30);
  assert.equal(min("2026-12-22", "2026-12-23T03:00:00Z"), 30);
  assert.equal(min("2026-12-22", "2026-12-23T06:55:00Z"), 20);
  assert.equal(min("2026-12-22", "2026-12-23T07:20:00Z"), 5);
});
