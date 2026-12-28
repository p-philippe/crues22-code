import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// Le Runtime Cache est partagé : deux lectures sous la même clé se relisent
// l'une l'autre, avec des données d'une autre forme.
test("chaque lecture en cache a sa propre clé", () => {
  const dir = new URL("../server/", import.meta.url);
  const cles = readdirSync(dir)
    .filter((f) => f.endsWith(".ts"))
    .flatMap((f) => [...readFileSync(new URL(f, dir), "utf8").matchAll(/\bcached(?:<[^(]*>)?\(\s*(["`])(.+?)\1/g)].map((m) => m[2]));
  assert.ok(cles.includes("surcote-shom") && cles.includes("surcote-bulletin-v2"), "clés lues");
  assert.deepEqual(cles.filter((c, i) => cles.indexOf(c) !== i), []);
});
