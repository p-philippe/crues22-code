import test from "node:test";
import assert from "node:assert/strict";
import { bulleMeteo } from "./bulle-meteo.ts";

const heures = (debut, n) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(`${debut}:00Z`);
    d.setUTCHours(d.getUTCHours() + i);
    return d.toISOString().slice(0, 16);
  });

const item = () => ({
  id: "lannion",
  name: "Lannion",
  zone: "Trégor",
  hourly: {
    time: heures("2026-12-25T00:00", 48),
    precipitation: Array.from({ length: 48 }, (_, i) => (i >= 21 && i < 45 ? 0.5 : 0)),
    temperature_2m: Array.from({ length: 48 }, (_, i) => 5 + i / 10),
    wind_speed_10m: Array(48).fill(20),
    wind_gusts_10m: Array(48).fill(42),
    wind_direction_10m: Array(48).fill(250),
    pressure_msl: Array(48).fill(1012),
  },
  daily: {
    time: ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30"],
    precipitation_sum: [9, 1.5, 12, null, 0, 3, 4],
    temperature_2m_min: [2, 3, 6, 7, 4, 1, 0],
    temperature_2m_max: [8, 9, 11, 12, 9, 7, 6],
  },
  rainNow: 0,
  rain12h: null,
  rain24h: 0,
});

test("bulle : temps du moment, 24 h à venir et 5 jours à partir d'aujourd'hui", () => {
  const b = bulleMeteo(item(), "2026-12-25T21:00", "2026-12-25", "2026-12-26");
  assert.equal(b.heure, "2026-12-25T21:00");
  assert.equal(b.temperature, 7.1);
  assert.equal(b.pluieHeure, 0.5);
  assert.equal(b.rafales, 42);
  assert.equal(b.pluie24h, 12);
  assert.deepEqual(
    b.jours.map((j) => j.date),
    ["2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29"],
  );
  assert.deepEqual(b.jours.filter((j) => j.choisi).map((j) => j.date), ["2026-12-26"]);
  assert.equal(b.jours[0].aujourdhui, true);
  // Une pluie non fournie reste « non fournie », jamais 0.
  assert.equal(b.jours[2].pluie, null);
});

test("bulle : prévision qui ne couvre plus l'heure courante → pas de « maintenant »", () => {
  const b = bulleMeteo(item(), "2026-12-27T09:00", "2026-12-27", "2026-12-27");
  assert.equal(b.heure, null);
  assert.equal(b.temperature, null);
  assert.equal(b.pluie24h, null);
  assert.equal(b.jours[0].date, "2026-12-27");
});
