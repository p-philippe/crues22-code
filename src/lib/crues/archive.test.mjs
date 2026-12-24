import assert from "node:assert/strict";
import { test } from "node:test";
import {
  INTERVALLE_MIN_MS,
  cheminInstantane,
  cheminPrevision,
  decision,
  instantane,
  jourDuChemin,
  moisCouverts,
  previsionAArchiver,
} from "./archive.mjs";

const NOW = Date.parse("2026-12-20T15:07:00Z");
const carte = (count, echeance) => ({ count, communes: [], detail: [], echeance, ancienne: false });
const vigilance = (over = {}) => ({
  bulletinAt: "2026-12-20T14:55:10.000Z",
  source: "Vigicrues (connecteur Crues 22)",
  text: "« Pas de vigilance particulière requise. »",
  maxLevel: 0,
  troncons: [
    { code: "BT13", name: "BT13", level: 0 },
    { code: "BT2", name: "BT2", level: 0 },
  ],
  apic: carte(0, "Dimanche 20 décembre à 16h00"),
  flash: carte(0, "Dimanche 20 décembre à 16h00"),
  lu: "2026-12-20T15:06:00Z",
  remarks: [],
  ...over,
});
const pack = (vigi = {}) => ({
  emission: "2026-12-20",
  calculeLe: "2026-12-20T08:51:39Z",
  lu: "2026-12-20T15:00:00Z",
  stations: [
    { code: "A", vigicrues: { statut: "station_sans_prevision" } },
    {
      code: "B",
      vigicrues: {
        statut: "aucune_prevision_en_cours",
        libelle: "Aucune prévision en cours",
        produiteLe: null,
        horizon: null,
        hauteur: null,
        debit: null,
        ...vigi,
      },
    },
  ],
});
const inst = (v = vigilance(), p = pack(), now = NOW) =>
  instantane({
    vigilance: v,
    pack: p,
    situation: { at: "x", etat: "calme", titre: "t", text: "texte" },
    now,
  });

test("instantané : garde la vigilance, les prévisions Vigicrues utiles et le bulletin du site", () => {
  const i = inst();
  assert.equal(i.vigilance.maxLevel, 0);
  assert.deepEqual(Object.keys(i.previsionsVigicrues), ["B"]);
  assert.equal(i.bulletinSite.text, "texte");
  assert.equal(i.enregistreLe, "2026-12-20T15:07:00.000Z");
});

test("empreinte : insensible aux dates de lecture, à l'échéance des cartes et au libellé", () => {
  const a = inst();
  const b = inst(
    vigilance({
      lu: "2026-12-20T16:00:00Z",
      apic: carte(0, "Dimanche 20 décembre à 17h00"),
      remarks: ["lent"],
    }),
    pack({ libelle: "autre", horizon: { heures_restantes: 3 } }),
    NOW + 3600_000,
  );
  assert.equal(a.empreinte, b.empreinte);
});

test("empreinte : change avec la vigilance, une alerte APIC, la phrase du SPC ou une prévision", () => {
  const base = inst().empreinte;
  const jaune = vigilance({
    maxLevel: 1,
    troncons: [
      { code: "BT13", level: 1 },
      { code: "BT2", level: 0 },
    ],
  });
  assert.notEqual(inst(jaune).empreinte, base);
  const apic = vigilance({
    apic: { ...carte(1, "x"), detail: [{ nom: "Lannion", code: "22113", niveau: 1 }] },
  });
  assert.notEqual(inst(apic).empreinte, base);
  assert.notEqual(inst(vigilance({ text: "« Vigilance jaune. »" })).empreinte, base);
  assert.notEqual(
    inst(vigilance(), pack({ statut: "prevision_en_cours", produiteLe: "2026-12-20T14:00:00Z" }))
      .empreinte,
    base,
  );
  assert.notEqual(inst(vigilance({ bulletinAt: "2026-12-21T09:00:00Z" })).empreinte, base);
});

test("décision : écrire au premier passage, puis seulement si quelque chose a changé", () => {
  const i = inst();
  assert.equal(decision({ inst: i, etat: {}, now: NOW }), "ecrire");
  assert.equal(decision({ inst: i, etat: { empreinte: i.empreinte }, now: NOW }), "inchange");
});

test("décision : pas deux écritures à moins de 40 min (le passage suivant écrira)", () => {
  const i = inst();
  const recente = new Date(NOW - INTERVALLE_MIN_MS + 60_000).toISOString();
  const ancienne = new Date(NOW - INTERVALLE_MIN_MS - 60_000).toISOString();
  assert.equal(
    decision({ inst: i, etat: { empreinte: "autre", derniereEcriture: recente }, now: NOW }),
    "trop-tot",
  );
  assert.equal(
    decision({ inst: i, etat: { empreinte: "autre", derniereEcriture: ancienne }, now: NOW }),
    "ecrire",
  );
});

test("décision : rien sans vigilance lue (on n'archive pas une panne de lecture)", () => {
  const i = instantane({ vigilance: null, pack: pack(), situation: null, now: NOW });
  assert.equal(decision({ inst: i, etat: {}, now: NOW }), "sans-donnees");
});

test("prévision expérimentale : une fois par émission", () => {
  const p = pack();
  assert.equal(previsionAArchiver(p, {}), true);
  assert.equal(previsionAArchiver(p, { emission: "2026-12-20|2026-12-20T08:51:39Z" }), false);
  assert.equal(previsionAArchiver(p, { emission: "2026-12-19|2026-12-19T08:50:00Z" }), true);
  assert.equal(previsionAArchiver({ ...p, calculeLe: null }, {}), false);
});

test("chemins : un fichier par instantané (heure UTC), un par émission", () => {
  assert.equal(
    cheminInstantane("2026-12-20T15:07:00.000Z"),
    "archives/vigilance/2026/12/20/1507Z.json",
  );
  assert.equal(cheminPrevision("2026-12-20"), "archives/prevision-j0/2026-12-20.json");
  assert.equal(jourDuChemin("archives/vigilance/2026/12/20/1507Z.json"), "2026-12-20");
  assert.equal(jourDuChemin("archives/prevision-j0/2026-12-20.json"), "2026-12-20");
});

test("mois couverts par une période, à cheval sur deux années", () => {
  assert.deepEqual(moisCouverts("2026-12-15", "2027-01-10"), ["2026/12", "2027/01"]);
});
