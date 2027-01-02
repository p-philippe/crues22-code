import test from "node:test";
import assert from "node:assert/strict";
import {
  carteOpenMeteo,
  carteSecours,
  couleur,
  directionTexte,
  beaufortCourt,
  beaufortTexte,
  fleches,
  rafaleDuPoint,
  rafaleMax,
  ventDuPoint,
  CLASSES_VENT,
  rafalesParJour,
  resume,
  valeur,
  type CommuneMeteo,
  type PluieCommunes,
  type VentCommunes,
} from "./meteo-carte";
import type { ReleveMf } from "./meteo-commune";

// 29 décembre 2026, 17 h à Paris (16 h UTC).
const NOW = Date.parse("2026-12-29T16:00:00Z");
// Minuit de Paris le 29 (23 h UTC le 28), heures datées à la fin de l'heure.
const MINUIT = Date.parse("2026-12-28T23:00:00Z") / 1000;
const time = Array.from({ length: 6 * 24 }, (_, k) => MINUIT + k * 3600);

const communes: CommuneMeteo[] = [
  { c: "22001", n: "Allineuc", p: [48.3, -2.9] },
  { c: "22278", n: "Saint-Brieuc", p: [48.51, -2.77] },
];
const points: Array<[number, number]> = [[48.3, -2.9], [48.5, -2.8], [48.51, -2.77]];

function lecture({ mm = (_k: number): number | null => 1, lu = NOW - 30 * 60000 } = {}): PluieCommunes {
  return {
    lu_le: new Date(lu).toISOString(),
    time,
    points,
    // dixièmes de mm
    pluie: points.map((_, n) => time.map((_, k) => (n === 2 ? 20 : mm(k)))),
    communes: { 22278: 2 },
  };
}

function vent(lu = NOW): VentCommunes {
  return {
    lu_le: new Date(lu).toISOString(),
    time,
    points,
    vent: points.map(() => time.map(() => 20)),
    rafales: points.map(() => time.map((_, k) => (k === 24 + 14 ? 95 : 40))),
    direction: points.map(() => time.map(() => 270)),
  };
}

test("jours de Paris : aujourd'hui d'abord, heures de 0 h à 23 h, cumul et cumul sur 4 jours", () => {
  const c = carteOpenMeteo(lecture(), vent(), communes, NOW);
  assert.deepEqual(c.jours, ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"]);
  assert.equal(c.heures.length, 96);
  assert.equal(c.heures[0], "2026-12-29T00:00");
  assert.equal(c.heures[95], "2027-01-01T23:00");
  // 24 heures à 0,1 mm
  assert.equal(valeur(c, "22001", 0), 2.4);
  assert.equal(valeur(c, "22001", "4j"), 9.6);
  // Saint-Brieuc prend le point de son secteur, imposé par la lecture.
  assert.equal(valeur(c, "22278", 1), 48);
  const r = resume(c, communes, 0)!;
  assert.equal(r.moyenne, 25.2);
  assert.deepEqual(r.max, { n: "Saint-Brieuc", v: 48 });
  // Une commune entre 1 et 5 mm, une au-delà de 40 mm : la case du jour le montre.
  assert.deepEqual(r.parTranche, [0, 1, 0, 0, 0, 1]);
  assert.equal(r.sansValeur, 0);
  assert.deepEqual(resume(c, communes, "4j")!.parTranche, [0, 1, 0, 0, 1]);
});

test("heure inconnue : le jour reste sans cumul, le cumul sur 4 jours aussi", () => {
  const c = carteOpenMeteo(lecture({ mm: (k) => (k === 30 ? null : 1) }), null, communes, NOW);
  assert.equal(valeur(c, "22001", 0), 2.4);
  assert.equal(valeur(c, "22001", 1), null);
  assert.equal(valeur(c, "22001", "4j"), null);
  assert.equal(couleur(null, 0), "#b9c0c7");
});

test("lecture trop ancienne ou commune sans point : refusées", () => {
  assert.throws(() => carteOpenMeteo(lecture({ lu: NOW - 4 * 3600000 }), null, communes, NOW), /trop ancienne/);
  assert.throws(
    () => carteOpenMeteo(lecture(), null, [...communes, { c: "22999", n: "Ailleurs", p: [47, -1] as [number, number] }], NOW),
    /point de pluie absent/,
  );
});

test("vent : pris aux mêmes points et heures seulement ; rafale la plus forte de chaque jour", () => {
  const c = carteOpenMeteo(lecture(), vent(), communes, NOW);
  const r = rafalesParJour(c, "22001")!;
  assert.equal(r[1]?.kmh, 95);
  assert.equal(r[1]?.heure, "2026-12-30T14:00");
  assert.equal(directionTexte(r[1]?.dir ?? null), "d’ouest");
  const autre = vent();
  autre.points = [[48.3, -2.9], [48.6, -2.8], [48.51, -2.77]];
  assert.equal(carteOpenMeteo(lecture(), autre, communes, NOW).vent, null);
  assert.equal(carteOpenMeteo(lecture(), vent(NOW - 5 * 3600000), communes, NOW).vent, null);
  const calme = vent();
  calme.vent = points.map(() => time.map(() => null));
  assert.equal(carteOpenMeteo(lecture(), calme, communes, NOW).vent, null, "vent jamais lu : pas de vent nul affiché");
});

test("couleurs : une borne va dans la tranche du dessus ; tranches d'Eau 22 sur 4 jours", () => {
  assert.equal(couleur(4.9, "4j"), "#eef2f6");
  assert.equal(couleur(5, "4j"), "#c3d8ee");
  assert.equal(couleur(50, "4j"), "#4b1c8c");
  assert.equal(couleur(0.9, 0), "#eef2f6");
  assert.equal(couleur(40, 2), "#4b1c8c");
  assert.equal(directionTexte(0), "du nord");
  assert.equal(directionTexte(100), "d’est");
  assert.equal(directionTexte(null), null);
});

test("secours Météo-France : pluie seule, jours complets seulement, refus sans les communes", () => {
  const releve: ReleveMf = {
    genere_utc: "2026-12-29T15:51:10Z",
    calculs: { arome: "2026-12-29T09:00:00Z", arpege: "2026-12-29T12:00:00Z" },
    arome_jusqu_a: "2026-12-31T12:00:00Z",
    // 10 h UTC le 28 : fin de l'heure de 11 h de Paris.
    premiere_heure: "2026-12-28T10:00:00Z",
    points: [[48.3, -2.9], [48.51, -2.77]],
    // 102 h : jusqu'au 1er janvier 15 h UTC
    pluie: [Array.from({ length: 102 }, () => 10), Array.from({ length: 102 }, () => 5)],
  };
  const c = carteSecours(releve, communes, "Open-Meteo ne répond pas", NOW);
  assert.equal(c.source, "meteo-france-secours");
  assert.equal(c.vent, null);
  assert.equal(valeur(c, "22001", 0), 24);
  assert.equal(valeur(c, "22278", 2), 12);
  assert.equal(valeur(c, "22001", 3), null, "1er janvier incomplet");
  assert.equal(valeur(c, "22001", "4j"), null);
  assert.throws(
    () => carteSecours({ ...releve, points: [[48.3, -2.9]], pluie: [releve.pluie[0]] }, communes, "x", NOW),
    /sans les points des communes/,
  );
  assert.throws(() => carteSecours(releve, communes, "x", NOW + 20 * 3600000), /trop ancien/);
});

/** Vent moyen de 20 km/h, sauf 58 km/h (force 7) le 30 à 14 h, à l'heure de la rafale de 95 km/h. */
function ventFort(): VentCommunes {
  const v = vent();
  v.vent = points.map(() => time.map((_, k) => (k === 24 + 14 ? 58 : 20)));
  return v;
}

test("carte du vent : vent moyen le plus fort du jour selon Beaufort, rafales à côté, pas de cumul, flèches", () => {
  const c = carteOpenMeteo(lecture(), ventFort(), communes, NOW);
  assert.equal(valeur(c, "22001", 0, "vent"), 20);
  assert.equal(valeur(c, "22001", 1, "vent"), 58, "le vent moyen colorie la carte, pas la rafale");
  assert.equal(valeur(c, "22001", "4j", "vent"), null, "le vent ne s'additionne pas");
  const r = resume(c, communes, 1, "vent")!;
  assert.deepEqual(r.max, { n: "Allineuc", v: 58 });
  // 58 km/h : force 7 (rang 4 des 10 tranches) pour les deux communes.
  assert.deepEqual(r.parTranche, [0, 0, 0, 0, 2, 0, 0, 0, 0, 0]);
  assert.deepEqual(rafaleMax(c, communes, 1), { n: "Allineuc", v: 95 });
  assert.equal(ventDuPoint(c, 0, 1)?.heure, "2026-12-30T14:00");
  // Bornes de Beaufort (km/h) : une borne va dans la force du dessus.
  assert.equal(CLASSES_VENT.length, 10);
  assert.equal(couleur(19, 0, "vent"), "#f2f5f3");
  assert.equal(couleur(20, 0, "vent"), "#dcefe6");
  assert.equal(couleur(61, 0, "vent"), "#5fb39c");
  assert.equal(couleur(62, 0, "vent"), "#2f8f86");
  assert.equal(couleur(117, 0, "vent"), "#6a2f8e");
  assert.equal(couleur(118, 0, "vent"), "#3d0b4f");
  assert.equal(couleur(null, 0, "vent"), "#b9c0c7");
  assert.equal(beaufortTexte(58), "force 7 (grand frais)");
  assert.equal(beaufortTexte(10), "force 3 ou moins (calme à petite brise)");
  assert.equal(beaufortCourt(120), "force 12");
  assert.equal(beaufortCourt(null), null);
  // Une flèche par point utilisé (Saint-Brieuc prend le point 2) ; vent d'ouest → vers l'est.
  const f = fleches(c, 1);
  assert.equal(f.length, 2);
  assert.deepEqual(f[0], { p: [48.3, -2.9], vers: 90, kmh: 58 });
});

test("carte du vent : heure manquante = jour sans valeur ; secours sans vent = rien", () => {
  const trou = ventFort();
  trou.vent[0][24 + 3] = null;
  const c = carteOpenMeteo(lecture(), trou, communes, NOW);
  assert.equal(ventDuPoint(c, 0, 1), null, "le vent manquant a pu être le plus fort");
  assert.equal(valeur(c, "22001", 1, "vent"), null);
  assert.equal(valeur(c, "22001", 0, "vent"), 20);
  const sansRafale = ventFort();
  sansRafale.rafales[0][24 + 3] = null;
  const c2 = carteOpenMeteo(lecture(), sansRafale, communes, NOW);
  assert.equal(rafaleDuPoint(c2, 0, 1), null, "la rafale manquante a pu être la plus forte");
  assert.equal(valeur(c2, "22001", 1, "vent"), 58);
  const sans = carteOpenMeteo(lecture(), null, communes, NOW);
  assert.equal(valeur(sans, "22001", 0, "vent"), null);
  assert.deepEqual(fleches(sans, 0), []);
  assert.equal(resume(sans, communes, 0, "vent"), null);
  assert.equal(rafaleMax(sans, communes, 0), null);
});
