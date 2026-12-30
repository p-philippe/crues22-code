import assert from "node:assert/strict";
import { test } from "node:test";
import { METEO_ZONES } from "../src/lib/crues/catalog";
import { calculsSecours, depuisRelecture, lectureCommuneValable, paquetMeteo, secoursMeteoFrance, type ReleveMf } from "../src/lib/crues/meteo-commune";

const H = 3600;
const minuit = Date.parse("2026-12-25T23:00:00Z") / 1000; // 26/12, 0 h à Paris
const suite = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
const zone = {
  hourly: {
    time: suite(144, (i) => minuit + i * H),
    precipitation: suite(144, (i) => i),
    temperature_2m: suite(144, () => 8),
  },
  daily: { time: suite(6, (i) => minuit + i * 24 * H), precipitation_sum: suite(6, (i) => i) },
};
const brut = {
  lu_le: "2026-12-26T22:06:00.000Z",
  meteo: METEO_ZONES.map(() => zone),
  ville: null,
};

test("une lecture par heure, à partir de HH:05", () => {
  const t = (s: string) => Date.parse(`2026-12-26T${s}:00Z`);
  assert.equal(depuisRelecture(t("10:05")), 0);
  assert.equal(depuisRelecture(t("10:20")), 15 * 60_000);
  assert.equal(depuisRelecture(t("11:04")), 59 * 60_000);
});

test("lecture du connecteur : refusée si un secteur, sa pluie ou sa date manque", () => {
  assert.ok(lectureCommuneValable(brut));
  assert.ok(!lectureCommuneValable(null));
  assert.ok(!lectureCommuneValable({ ...brut, lu_le: "" }));
  assert.ok(!lectureCommuneValable({ ...brut, meteo: brut.meteo.slice(1) }));
  assert.ok(!lectureCommuneValable({ ...brut, meteo: brut.meteo.map(() => ({ hourly: { time: zone.hourly.time } })) }));
});

test("le paquet suit l'heure où il est servi, pas celle de la lecture", () => {
  const p = paquetMeteo(brut, Date.parse("2026-12-26T14:30:00Z")); // 15 h 30 à Paris
  const z = p.meteo[0];
  assert.equal(p.meteo.length, METEO_ZONES.length);
  assert.equal(z.hourly.time[0], "2026-12-26T00:00");
  assert.equal(z.hourly.time.length, 120);
  assert.equal(z.rainNow, 15);
  assert.equal(z.rain12h, suite(12, (i) => i + 3).reduce((a, b) => a + b));
  assert.equal(z.rain24h, suite(24, (i) => i + 15).reduce((a, b) => a + b));
  assert.equal(p.fetchedAt, brut.lu_le);
});

test("après minuit, une lecture de la veille commence bien à aujourd'hui", () => {
  const z = paquetMeteo(brut, Date.parse("2026-12-26T23:02:00Z")).meteo[0];
  assert.equal(z.hourly.time[0], "2026-12-27T00:00");
  assert.equal(z.hourly.time.length, 120);
  assert.deepEqual(z.daily.time[0], "2026-12-27");
  assert.equal(z.daily.time.length, 5);
  assert.equal(z.daily.precipitation_sum[0], 1);
});

test("sols : l'indice de Météo-France passe tel quel, vide s'il n'a pas été lu", () => {
  const a = Date.parse("2026-12-26T14:30:00Z");
  const sols = [{ id: "dinan", v: 0.71, jour: "2026-12-25" }];
  assert.deepEqual(paquetMeteo(brut, a, sols).sols, sols);
  assert.deepEqual(paquetMeteo(brut, a).sols, []);
});

// Relevé du secours Météo-France (connecteur, /pluie-mf.json) : 1 mm chaque
// heure pendant 90 h depuis le 26/12 10 h UTC, puis plus rien.
const releve = (pluie = suite(100, (k) => (k < 90 ? 10 : null))): ReleveMf => ({
  genere_utc: "2026-12-27T13:44:00Z",
  calculs: { arome: "2026-12-27T09:00:00Z", arpege: "2026-12-27T06:00:00Z" },
  arome_jusqu_a: "2026-12-29T12:00:00Z",
  premiere_heure: "2026-12-26T10:00:00Z",
  points: [[48.0, -3.0], ...METEO_ZONES.map((z): [number, number] => [z.lat, z.lon])],
  pluie: [suite(100, () => 0), ...METEO_ZONES.map(() => pluie)],
});
const aMidi = Date.parse("2026-12-27T13:30:00Z"); // 14 h 30 à Paris

test("secours Météo-France : pluie horaire, jours de Paris complets seulement", () => {
  const mf = secoursMeteoFrance(releve(), "Open-Meteo indisponible (HTTP 429)", aMidi);
  const z = mf.meteo[0];
  assert.equal(z.hourly?.time?.length, 90);
  assert.equal(z.hourly?.time?.[0], Date.parse("2026-12-26T10:00:00Z") / 1000);
  assert.equal((z.hourly?.precipitation as number[])[0], 1);
  // Le 26 commence à 11 h (Paris) et le 30 s'arrête à 4 h : écartés.
  assert.deepEqual(z.daily?.precipitation_sum, [24, 24, 24]);
  const p = paquetMeteo({ ...mf, ville: null }, aMidi);
  assert.equal(p.source, "meteo-france-secours");
  assert.equal(p.secours?.calcul_arome, "2026-12-27T09:00:00Z");
  assert.equal(p.secours?.pourquoi, "Open-Meteo indisponible (HTTP 429)");
  assert.equal(p.fetchedAt, "2026-12-27T13:44:00Z");
  const s = p.meteo[0];
  assert.deepEqual(s.daily.time, ["2026-12-27", "2026-12-28", "2026-12-29"]);
  assert.equal(s.hourly.time[0], "2026-12-27T00:00");
  assert.equal(s.rainNow, 1);
  assert.equal(s.rain12h, 12);
  assert.equal(s.rain24h, 24);
  assert.equal(s.hourly.temperature_2m.length, 0);
  assert.equal(calculsSecours(p.secours!), "calcul AROME de 10\u00a0h jusqu’à mardi 13\u00a0h, puis ARPEGE de 7\u00a0h");
});

test("secours Météo-France : un trou dans la journée l'écarte du cumul", () => {
  const pluie = suite(100, (k) => (k < 90 ? 10 : null));
  pluie[50] = null; // 28/12, 13 h à Paris
  const z = secoursMeteoFrance(releve(pluie), "x", aMidi).meteo[0];
  assert.equal(z.daily?.precipitation_sum?.length, 2);
  assert.equal(z.hourly?.time?.length, 90);
});

test("secours Météo-France refusé : trop ancien, postérieur, secteur absent", () => {
  assert.throws(() => secoursMeteoFrance(releve(), "x", Date.parse("2026-12-28T04:00:00Z")), /trop ancien/);
  assert.throws(() => secoursMeteoFrance(releve(), "x", Date.parse("2026-12-27T07:00:00Z")), /postérieur/);
  const sans = { ...releve(), points: releve().points.slice(0, 3) };
  assert.throws(() => secoursMeteoFrance(sans, "x", aMidi), /absent du relevé/);
});

test("une lecture Open-Meteo n'est pas donnée comme secours", () => {
  const p = paquetMeteo(brut, Date.parse("2026-12-26T14:30:00Z"));
  assert.equal(p.source, "open-meteo");
  assert.equal(p.secours, undefined);
});

test("le paquet dit qui a lu Open-Meteo : connecteur, ou ce site en secours", () => {
  const now = Date.parse("2026-12-26T22:30:00Z");
  assert.equal(paquetMeteo({ ...brut, lecteur: "connecteur" }, now).lecteur, "connecteur");
  assert.equal(paquetMeteo({ ...brut, lecteur: "direct" }, now).lecteur, "direct");
});
