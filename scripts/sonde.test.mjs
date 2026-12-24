import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bilan,
  niveauxOfficiels,
  parisJour,
  situation,
  verifHydro,
  verifMarees,
  verifPrevision,
  verifRelief,
  verifArchive,
  verifVigilance,
} from "./sonde-regles.mjs";
import { aJuger, decision, empreinteDe, TITRES } from "./sonde-ticket.mjs";

const NOW = Date.parse("2026-12-20T15:00:00Z"); // 16 h à Paris
const il = (h) => new Date(NOW - h * 3_600_000).toISOString();
const statuts = (cs) => Object.fromEntries(cs.map((c) => [c.nom, c.statut]));

const STATIONS = [
  { code: "A", name: "Station A", s1: 1, s2: 2 },
  { code: "B", name: "Station B", s1: null, s2: 1.5 },
];
const CODES = ["BT1", "BT2"];
const vigi = (levels, extra = {}) => ({
  troncons: CODES.map((code, i) => ({ code, level: levels[i] })),
  maxLevel: Math.max(...levels),
  bulletinAt: il(3),
  apic: { count: 0 },
  flash: { count: 0 },
  ...extra,
});

test("vigilance : plus basse sur le site que sur Vigicrues → erreur", () => {
  const s = statuts(verifVigilance(vigi([0, 0]), { BT1: 1, BT2: 0 }, { codes: CODES, now: NOW }));
  assert.equal(s["Vigilance : comparaison Vigicrues"], "erreur");
});

test("vigilance : plus haute sur le site → avertissement ; identique → ok", () => {
  assert.equal(
    statuts(verifVigilance(vigi([1, 0]), { BT1: 0, BT2: 0 }, { codes: CODES, now: NOW }))[
      "Vigilance : comparaison Vigicrues"
    ],
    "avertissement",
  );
  assert.equal(
    statuts(verifVigilance(vigi([1, 0]), { BT1: 1, BT2: 0 }, { codes: CODES, now: NOW }))[
      "Vigilance : comparaison Vigicrues"
    ],
    "ok",
  );
});

test("vigilance : tronçon non lu sur le site alors que Vigicrues est en jaune → erreur", () => {
  const s = statuts(verifVigilance(vigi([-1, 0]), { BT1: 1, BT2: 0 }, { codes: CODES, now: NOW }));
  assert.equal(s["Vigilance : comparaison Vigicrues"], "erreur");
  assert.equal(s["Vigilance : tronçons"], "avertissement");
});

test("vigilance : en-tête plus bas que les tronçons → erreur", () => {
  const s = statuts(
    verifVigilance(vigi([2, 0], { maxLevel: 0 }), { BT1: 2, BT2: 0 }, { codes: CODES, now: NOW }),
  );
  assert.equal(s["Vigilance : niveau affiché"], "erreur");
});

test("vigilance : Vigicrues illisible → avertissement, pas d'erreur", () => {
  const cs = verifVigilance(vigi([0, 0]), null, { codes: CODES, now: NOW });
  assert.equal(bilan(cs).statut, "avertissement");
});

test("vigilance : API en échec → erreur", () => {
  assert.equal(
    bilan(verifVigilance({ error: "connecteur" }, {}, { codes: CODES, now: NOW })).statut,
    "erreur",
  );
});

test("InfoVigiCru : 1 = vert … 4 = rouge, tronçons du 22 seulement", () => {
  const geo = {
    features: [
      { properties: { CdEntCru: "BT1", NivInfViCr: 2 } },
      { properties: { CdEntCru: "BT2", NivInfViCr: 1 } },
      { properties: { CdEntCru: "XX9", NivInfViCr: 4 } },
    ],
  };
  assert.deepEqual(niveauxOfficiels(geo, CODES), { BT1: 1, BT2: 0 });
});

const hydro = (fetchedAt, ageMesures, extra = {}) => ({
  fetchedAt,
  observations: {
    A: { date: il(ageMesures), heightM: 0.5 },
    B: { date: il(ageMesures), heightM: 0.5 },
  },
  ...extra,
});

test("hauteurs : relevé figé depuis plus de 6 h → erreur", () => {
  assert.equal(
    statuts(verifHydro(hydro(il(7), 1), { stations: STATIONS, now: NOW }))[
      "Hauteurs : relevé du site"
    ],
    "erreur",
  );
});

test("hauteurs : Hub'Eau en retard → avertissement seulement (le site date les mesures)", () => {
  const cs = verifHydro(hydro(il(0.05), 3), { stations: STATIONS, now: NOW });
  assert.equal(statuts(cs)["Hauteurs : mesures Hub'Eau"], "avertissement");
  assert.equal(bilan(cs).statut, "avertissement");
});

test("hauteurs : tout récent → ok ; API en échec → erreur", () => {
  assert.equal(
    bilan(verifHydro(hydro(il(0.05), 1), { stations: STATIONS, now: NOW })).statut,
    "ok",
  );
  assert.equal(
    bilan(verifHydro({ error: "Hub'Eau" }, { stations: STATIONS, now: NOW })).statut,
    "erreur",
  );
});

test("prévision 48 h : celle de la veille admise le matin, pas l'après-midi", () => {
  const matin = Date.parse("2026-12-20T08:00:00Z"); // 9 h à Paris
  const p = (emission) => ({ emission, stations: [{ code: "A" }] });
  assert.equal(
    statuts(verifPrevision(p("2026-12-19"), { codes: ["A"], now: matin }))[
      "Prévision 48 h : émission"
    ],
    "ok",
  );
  assert.equal(
    statuts(verifPrevision(p("2026-12-19"), { codes: ["A"], now: NOW }))[
      "Prévision 48 h : émission"
    ],
    "avertissement",
  );
  assert.equal(
    statuts(verifPrevision(p("2026-12-17"), { codes: ["A"], now: NOW }))[
      "Prévision 48 h : émission"
    ],
    "erreur",
  );
  assert.equal(
    statuts(verifPrevision(p("2026-12-20"), { codes: ["A"], now: NOW }))[
      "Prévision 48 h : émission"
    ],
    "ok",
  );
});

test("carte 3D : relevé figé → erreur ; stations manquantes → avertissement", () => {
  const h = { A: [0.5], B: [0.5] };
  assert.equal(
    statuts(verifRelief({ t: il(7), h, vig: { n: 0 } }, { codes: ["A", "B"], now: NOW }))[
      "Carte 3D : relevé"
    ],
    "erreur",
  );
  assert.equal(
    statuts(
      verifRelief({ t: il(0.05), h: { A: [0.5] }, vig: { n: 0 } }, { codes: ["A", "B"], now: NOW }),
    )["Carte 3D : stations"],
    "avertissement",
  );
});

test("marées : coefficients non lus → erreur (clé api-maree.fr)", () => {
  const s = statuts(verifMarees({ events: [{}], coeffSource: null, coeffError: "clé absente" }));
  assert.equal(s["Marées : coefficients"], "erreur");
});

test("situation : premier repère = s2 quand s1 manque ; mesure ancienne ignorée", () => {
  const h = {
    observations: {
      A: { date: il(3), heightM: 5 }, // au-dessus, mais de plus de 2 h
      B: { date: il(0.5), heightM: 1.6 }, // s1 absent → s2 = 1,5 m
    },
  };
  const s = situation({
    hydro: h,
    vigilance: { maxLevel: 0, apic: { count: 0 }, flash: { count: 0 } },
    stations: STATIONS,
    now: NOW,
  });
  assert.deepEqual(s.auDessusRepere, ["Station B (1.60 m ≥ 1.5 m)"]);
  assert.equal(s.crise, true);
});

test("bilan : le pire statut et l'empreinte triée des erreurs", () => {
  const b = bilan([
    { nom: "Z", statut: "erreur" },
    { nom: "A", statut: "erreur" },
    { nom: "M", statut: "avertissement" },
  ]);
  assert.deepEqual(b, { statut: "erreur", empreinte: "A | Z" });
});

test("ticket : ouvrir, compléter si l'anomalie change, refermer au retour à la normale", () => {
  const t = { number: 1, body: "…<!-- empreinte: A -->" };
  assert.equal(decision({ statut: "erreur", empreinte: "A" }, null, null), "ouvrir");
  assert.equal(decision({ statut: "erreur", empreinte: "A" }, t, "A"), "rien");
  assert.equal(decision({ statut: "erreur", empreinte: "A | B" }, t, "A"), "completer");
  assert.equal(decision({ statut: "avertissement", empreinte: "" }, t, "A"), "fermer");
  assert.equal(decision({ statut: "ok", empreinte: "" }, null, null), "rien");
});

test("ticket : l'empreinte la plus récente vient du dernier commentaire qui en porte une", () => {
  const t = { body: "<!-- empreinte: A -->" };
  assert.equal(empreinteDe(t, []), "A");
  assert.equal(
    empreinteDe(t, [{ body: "<!-- empreinte: A | B -->" }, { body: "sans marque" }]),
    "A | B",
  );
});

test("heure de Paris : jour et heure locale", () => {
  assert.deepEqual(parisJour(Date.parse("2026-12-20T23:30:00Z")), { jour: "2026-12-21", heure: 0 });
});

test("ticket de la sonde complète : seulement ses contrôles propres (navigateur, marées)", () => {
  const controles = [
    { nom: "Hauteurs", statut: "erreur" },
    { nom: "Marées : coefficients", statut: "ok", complet: true },
  ];
  assert.deepEqual(aJuger({ mode: "complet", controles }), {
    mode: "complet",
    titre: TITRES.complet,
    statut: "ok",
    empreinte: "",
  });
  assert.equal(aJuger({ mode: "leger", controles }).statut, "erreur");
  assert.equal(aJuger({ mode: "leger", controles }).titre, TITRES.leger);
});

test("archive : passage horaire arrêté depuis plus de 3 h → erreur ; état inconnu → avertissement", () => {
  const e = (j) => statuts(verifArchive(j, { now: NOW }));
  assert.equal(
    e({ dernierPassage: il(4), derniereEcriture: il(4) })["Archive : passage horaire"],
    "erreur",
  );
  assert.equal(
    e({ dernierPassage: il(0.5), derniereEcriture: il(5) })["Archive : passage horaire"],
    "ok",
  );
  assert.equal(
    e({ dernierPassage: null, derniereEcriture: null })["Archive : passage horaire"],
    "avertissement",
  );
  assert.equal(
    e({ dernierPassage: il(0.5), derniereEcriture: il(40) })["Archive : écriture"],
    "avertissement",
  );
});
