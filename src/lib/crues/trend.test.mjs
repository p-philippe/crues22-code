import assert from "node:assert/strict";
import test from "node:test";
import { tendance } from "./trend.ts";

const H = 3_600_000;

test("tendance : moins de deux mesures = insuffisant", () => {
  assert.deepEqual(tendance([]), { label: "insuffisant", cmh: 0, deltaM: 0, hours: 0 });
  assert.deepEqual(tendance([{ t: 0, h: 1 }]), { label: "insuffisant", cmh: 0, deltaM: 0, hours: 0 });
});

test("tendance : fenêtre de 3 h, seuil de 2 cm", () => {
  // +6 cm en 3 h : hausse, 2 cm/h ; la mesure d'il y a 5 h est hors fenêtre.
  const up = [
    { t: 0, h: 0.1 },
    { t: 2 * H, h: 0.3 },
    { t: 3.5 * H, h: 0.33 },
    { t: 5 * H, h: 0.36 },
  ];
  assert.deepEqual(tendance(up), { label: "hausse", cmh: 2, deltaM: 0.06, hours: 3 });
  // 1 cm en 3 h : stable.
  assert.equal(tendance([{ t: 0, h: 0.3 }, { t: 3 * H, h: 0.31 }]).label, "stable");
  assert.equal(tendance([{ t: 0, h: 0.4 }, { t: 2 * H, h: 0.3 }]).label, "baisse");
});

test("tendance : la vitesse se rapporte à la durée couverte, pas au nombre de points", () => {
  // 3 cm en 30 min = 6 cm/h.
  assert.equal(tendance([{ t: 0, h: 0.3 }, { t: 0.5 * H, h: 0.33 }]).cmh, 6);
});
