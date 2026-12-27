import { test } from "node:test";
import assert from "node:assert/strict";
import { decideSheet, proveSheet } from "../src/proof.ts";
import { parseBottle } from "../src/bottle.ts";

test("split digits never supply a trailing partial strength", () => {
  for (const value of ["1 . 5", "1. 5", "1 .5", "1..5", "1 5", "1.2.5", "1O5"]) {
    const line = "Metformin " + value + " mg";
    const { result } = decideSheet("MEDICINES\n" + line);
    assert.ok(result.status === "UNREADABLE" || !result.plan.medicines.length);
    const bottle = parseBottle(line);
    assert.ok("unreadable" in bottle || !bottle.dose);
  }
});

import { doseNumberOnLine } from "../src/dose-scan.ts";

test("citation allows redundant decimal zeros and rejects near matches", () => {
  for (const token of ["0.10", "0.100", "0,10"]) {
    assert.equal(doseNumberOnLine(token + " mg", 0.1), true);
  }
  assert.equal(doseNumberOnLine("10.00 mg", 10), true);
  for (const token of ["10.10", "0.101", "0.10000000000000001", "0.1.2", "0 . 1"]) {
    assert.equal(doseNumberOnLine(token + " mg", 0.1), false);
  }
});

test("a frequency elsewhere on the line cannot prove a substituted dose", () => {
  const text = "MEDICINES\nMetformin 500 mg by mouth 2 times daily";
  const { result, card } = decideSheet(text);
  if (result.status === "UNREADABLE") assert.fail("expected a readable example");
  const med = result.plan.medicines[0];
  assert.ok(med);
  assert.equal(med.dose.value, 500);
  med.dose = { ...med.dose, value: 2, raw: "2 mg" };
  const proof = proveSheet(text, result, card);
  assert.ok(proof.checks.some(check => check.id.startsWith("dose-on-line-") && !check.ok));
});
