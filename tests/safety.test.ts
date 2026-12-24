import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkBag, summarizeBag } from "../src/bag.ts";
import { parseBottle } from "../src/bottle.ts";
import { buildNightCard, cardQuotesOnlySheet } from "../src/card.ts";
import { repairOcrText } from "../src/ocr-clean.ts";
import { buildReconcileBoard } from "../src/reconcile.ts";
import { parseSheet } from "../src/sheet.ts";

test("a dose range is refused and the other complete line is kept", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/range-dose.txt", "utf8"));
  assert.equal(result.status, "CHECK");
  if (result.status !== "CHECK") return;
  assert.deepEqual(result.plan.medicines.map((item) => item.name), ["Paracetamol"]);
  assert.match(result.problems[0]?.reason ?? "", /dose range/);
  assert.equal(buildNightCard(result).some((item) => item.doseLabel === "2 mg" || item.doseLabel === "5 mg"), false);
});

test("two doses on one line choose neither dose", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/split-dose.txt", "utf8"));
  assert.equal(result.status, "CHECK");
  if (result.status !== "CHECK") return;
  assert.equal(result.plan.medicines.some((item) => item.name === "Furosemide"), false);
  assert.equal(cardQuotesOnlySheet(result, buildNightCard(result)), true);
});

test("a medicine listed under stop is left off the card", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/take-and-stop.txt", "utf8"));
  assert.equal(result.status, "CHECK");
  if (result.status !== "CHECK") return;
  assert.equal(result.plan.medicines.some((item) => /ibuprofen/i.test(item.name)), false);
  assert.equal(result.plan.medicines[0]?.dose.raw, "40 mg");
});

test("a medicine that matches an allergy line is left off the card", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/allergy-and-take.txt", "utf8"));
  assert.equal(result.status, "CHECK");
  if (result.status !== "CHECK") return;
  assert.equal(result.plan.medicines.some((item) => /penicillin/i.test(item.name)), false);
  assert.equal(
    buildNightCard(result).some((item) => item.kind === "medicine" && /penicillin/i.test(item.heading)),
    false,
  );
});

test("a plain bottle does not match a sheet concentration", () => {
  const sheet = parseSheet(readFileSync("fixtures/held-out/concentration-night.txt", "utf8"));
  assert.equal(sheet.status, "READY");
  if (sheet.status !== "READY") return;
  assert.equal(sheet.plan.medicines[0]?.concentration?.raw, "5 ml");
  assert.equal(
    buildNightCard(sheet).find((item) => item.kind === "medicine")?.doseLabel,
    "250 mg/5 ml",
  );
  const verdicts = checkBag(sheet.plan, ["AMOXICILLIN 250 MG"]);
  assert.equal(verdicts[0]?.kind, "CONCENTRATION_MISMATCH");
  assert.match(verdicts[0]?.detail ?? "", /250 mg\/5 ml/);
  assert.equal(summarizeBag(verdicts).safeToFollowSheet, false);
});

test("a matching concentration can match the sheet", () => {
  const sheet = parseSheet(readFileSync("fixtures/held-out/concentration-night.txt", "utf8"));
  if (sheet.status === "UNREADABLE") {
    assert.fail("concentration sheet should be readable");
    return;
  }
  const verdicts = checkBag(sheet.plan, ["AMOXICILLIN 250 MG/5 ML"]);
  assert.equal(verdicts[0]?.kind, "MATCH");
});

test("a bottle schedule that disagrees with the sheet chooses no schedule", () => {
  const sheet = parseSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  if (sheet.status === "UNREADABLE") {
    assert.fail("heart sheet should be readable");
    return;
  }
  const verdicts = checkBag(sheet.plan, ["LISINOPRIL 10 MG twice daily"]);
  assert.equal(verdicts[0]?.kind, "SCHEDULE_CONFLICT");
  assert.match(verdicts[0]?.sheetLine?.text ?? "", /once daily/);
});

test("a bottle with two doses chooses neither dose", () => {
  const bottle = parseBottle("FUROSEMIDE 20 MG OR 40 MG");
  assert.equal("unreadable" in bottle, false);
  if ("unreadable" in bottle) return;
  assert.equal(bottle.ambiguousDose, true);
  assert.equal(bottle.dose, null);
  const sheet = parseSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  if (sheet.status === "UNREADABLE") return;
  const verdicts = checkBag(sheet.plan, ["FUROSEMIDE 20 MG OR 40 MG"]);
  assert.equal(verdicts[0]?.kind, "DOSE_UNREADABLE");
  const board = buildReconcileBoard(sheet.plan, verdicts);
  assert.equal(board.find((row) => row.medicineName === "Furosemide")?.sheetDose, "40 mg");
});

test("a duplicate bottle stays on the reconciliation board", () => {
  const sheet = parseSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  if (sheet.status === "UNREADABLE") return;
  const verdicts = checkBag(sheet.plan, ["LISINOPRIL 10 MG", "LISINOPRIL 10 MG"]);
  const rows = buildReconcileBoard(sheet.plan, verdicts).filter((row) => row.medicineName === "Lisinopril");
  assert.equal(rows.length, 2);
  assert.equal(rows[1]?.kind, "DUPLICATE");
  assert.equal(rows.every((row) => row.sheetDose === "10 mg"), true);
});

test("a hold line is kept as stop and the held medicine stays off the card", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/hold-and-take.txt", "utf8"));
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.deepEqual(result.plan.medicines.map((item) => item.name), ["Furosemide"]);
  assert.equal(result.plan.stopped.some((line) => /warfarin/i.test(line.text)), true);
});

test("a taper line chooses no dose", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/taper-dose.txt", "utf8"));
  assert.equal(result.status, "CHECK");
  if (result.status !== "CHECK") return;
  assert.equal(result.plan.medicines.some((item) => /prednisolone/i.test(item.name)), false);
  assert.match(result.problems[0]?.reason ?? "", /changing dose/);
});

test("a rate dose chooses no single dose", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/rate-dose.txt", "utf8"));
  assert.equal(result.status, "CHECK");
  if (result.status !== "CHECK") return;
  assert.equal(result.plan.medicines.some((item) => /fentanyl/i.test(item.name)), false);
  assert.match(result.problems[0]?.reason ?? "", /rate/);
});

test("a penicillin allergy leaves amoxicillin off the card", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/penicillin-family.txt", "utf8"));
  assert.equal(result.status, "CHECK");
  if (result.status !== "CHECK") return;
  assert.equal(result.plan.medicines.some((item) => /amoxicillin/i.test(item.name)), false);
  assert.deepEqual(result.plan.medicines.map((item) => item.name), ["Paracetamol"]);
});

test("a take-prefix line keeps the sheet name and dose", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/take-prefix.txt", "utf8"));
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.deepEqual(
    result.plan.medicines.map((item) => `${item.name} ${item.dose.raw}`),
    ["Lisinopril 10 mg", "Metformin 500 mg"],
  );
});

test("a bottle route that disagrees with the sheet chooses no route", () => {
  const sheet = parseSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  if (sheet.status === "UNREADABLE") {
    assert.fail("heart sheet should be readable");
    return;
  }
  const verdicts = checkBag(sheet.plan, ["FUROSEMIDE 40 MG apply to the skin"]);
  assert.equal(verdicts[0]?.kind, "ROUTE_MISMATCH");
  assert.match(verdicts[0]?.sheetLine?.text ?? "", /by mouth/);
});

test("a bottle food instruction that disagrees with the sheet chooses none", () => {
  const sheet = parseSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  if (sheet.status === "UNREADABLE") return;
  const verdicts = checkBag(sheet.plan, ["METFORMIN 500 MG empty stomach"]);
  assert.equal(verdicts[0]?.kind, "FOOD_CONFLICT");
});

test("a capsule bottle does not match a tablet line", () => {
  const sheet = parseSheet(readFileSync("fixtures/held-out/take-prefix.txt", "utf8"));
  if (sheet.status === "UNREADABLE") {
    assert.fail("take-prefix sheet should be readable");
    return;
  }
  const verdicts = checkBag(sheet.plan, ["LISINOPRIL 10 MG capsules"]);
  assert.equal(verdicts[0]?.kind, "FORM_MISMATCH");
});

test("a CHECK sheet is not marked safe to follow", () => {
  const sheet = parseSheet(readFileSync("fixtures/held-out/range-dose.txt", "utf8"));
  if (sheet.status === "UNREADABLE") return;
  const verdicts = checkBag(sheet.plan, ["PARACETAMOL 500 MG"]);
  assert.equal(summarizeBag(verdicts, { sheetStatus: sheet.status, proofOk: true }).safeToFollowSheet, false);
});

test("OCR unit repair does not change the dose number", () => {
  assert.equal(repairOcrText("Furosemide 40 rng once daily"), "Furosemide 40 mg once daily");
  assert.equal(repairOcrText("Furosemide 4O mg").includes("40"), false);
});
