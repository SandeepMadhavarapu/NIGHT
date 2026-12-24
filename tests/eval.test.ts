import assert from "node:assert/strict";
import { test } from "node:test";
import { runEval } from "../src/eval/run.ts";

test("held-out eval invents no medicine and no dose", () => {
  const report = runEval();
  assert.equal(report.inventedMedicines, 0);
  assert.equal(report.inventedDoses, 0);
  assert.equal(report.statusCorrect, report.sheets);
  assert.equal(report.heldOutStatusCorrect, report.heldOutSheets);
  assert.equal(report.medicineExact, report.medicineExpected);
  assert.equal(report.cardsQuoteSheet, report.sheets);
  assert.equal(report.callIfExact, report.sheets);
  assert.equal(report.missedDoseExact, report.sheets);
  assert.equal(report.bagVerdictsCorrect, report.bagVerdicts);
  assert.equal(report.proofsOk, report.sheets);
  assert.deepEqual(report.failures, []);
});
