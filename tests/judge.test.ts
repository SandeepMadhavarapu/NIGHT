import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkBag } from "../src/bag.ts";
import { buildNightCard } from "../src/card.ts";
import { buildReconcileBoard, conflictBoardRow } from "../src/reconcile.ts";
import { parseSheet } from "../src/sheet.ts";
import { spokenCard } from "../src/spoken.ts";

test("reconcile board keeps the sheet dose when the bottle disagrees", () => {
  const sheet = parseSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  assert.equal(sheet.status, "READY");
  if (sheet.status !== "READY") return;
  const verdicts = checkBag(sheet.plan, ["FUROSEMIDE 20 MG tablets", "LISINOPRIL 10 MG", "METFORMIN 500 MG"]);
  const board = buildReconcileBoard(sheet.plan, verdicts);
  const furo = board.find((row) => row.medicineName === "Furosemide");
  assert.equal(furo?.sheetDose, "40 mg");
  assert.equal(furo?.kind, "DIFFERENT_DOSE");
  assert.match(furo?.detail ?? "", /20 mg/);
  assert.equal(board.some((row) => row.sheetDose === "20 mg"), false);
});

test("label conflict board keeps the sheet dose and chooses none", () => {
  const sheet = parseSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  assert.equal(sheet.status, "READY");
  if (sheet.status !== "READY") return;
  const row = conflictBoardRow(sheet.plan, {
    medicineName: "Furosemide",
    bottleText: "Barcode Furosemide 20 mg. Label FUROSEMIDE 40 MG.",
    detail: "The barcode and the printed label disagree. No dose was chosen.",
  });
  assert.equal(row.sheetDose, "40 mg");
  assert.equal(row.sheetLine, 6);
  assert.equal(row.kind, "LABEL_CONFLICT");
  assert.match(row.detail, /No dose was chosen/);
  assert.equal(row.bagText?.includes("20 mg"), true);
});

test("spoken card quotes sheet lines and invents no dose", () => {
  const sheet = parseSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  const card = buildNightCard(sheet);
  const spoken = spokenCard(card);
  assert.match(spoken, /Furosemide 40 mg/);
  assert.match(spoken, /Sheet line 6/);
  assert.equal(spoken.includes("20 mg"), false);
  assert.equal(spoken.includes("80 mg"), false);
});

test("incomplete dose stays off the spoken card", () => {
  const sheet = parseSheet(readFileSync("fixtures/held-out/incomplete-dose.txt", "utf8"));
  const spoken = spokenCard(buildNightCard(sheet));
  assert.match(spoken, /Lisinopril as directed/);
  assert.equal(/Lisinopril \d/.test(spoken), false);
});

test("unreadable sheet spoken card invents no dose", () => {
  const sheet = parseSheet("xx 12\n??");
  const spoken = spokenCard(buildNightCard(sheet));
  assert.match(spoken, /Card not built/);
  assert.equal(/\d+\s*mg/i.test(spoken), false);
});
