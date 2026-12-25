import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkBag } from "../src/bag.ts";
import { namesMatch } from "../src/aliases.ts";
import { runEval } from "../src/eval/run.ts";
import { buildPharmacistPacket } from "../src/packet.ts";
import { decideSheet } from "../src/proof.ts";
import { pharmacistQuestions } from "../src/questions.ts";
import { buildReceipt } from "../src/receipt.ts";
import { checkTeachBack } from "../src/teachback.ts";
import { lockTranscription } from "../src/transcribe.ts";
import { translateCard } from "../src/translate.ts";

test("percent and puff doses stay literal", () => {
  const cream = decideSheet(readFileSync("fixtures/unseen/percent-cream.txt", "utf8"));
  assert.equal(cream.result.status, "READY");
  if (cream.result.status === "READY") {
    assert.equal(cream.result.plan.medicines[0]?.dose.raw, "1%");
    assert.equal(cream.result.plan.medicines[0]?.dose.unit, "%");
  }

  const puff = decideSheet(readFileSync("fixtures/unseen/puff-only.txt", "utf8"));
  assert.equal(puff.result.status, "READY");
  if (puff.result.status === "READY") {
    assert.equal(puff.result.plan.medicines[0]?.dose.raw, "2 puffs");
    assert.equal(puff.result.plan.medicines[0]?.dose.unit, "puff");
  }
});

test("percent range chooses no dose", () => {
  const decided = decideSheet(`DISCHARGE INSTRUCTIONS
Patient: Sample Adult
Date: 25 Dec 2026

MEDICINES
Hydrocortisone 1-2% cream apply twice daily

CALL THE CLINIC IF
- Spreading redness
`);
  assert.equal(decided.result.status, "CHECK");
  if (decided.result.status === "CHECK") {
    assert.equal(decided.result.plan.medicines.length, 0);
  }
});

test("Tylenol matches acetaminophen and Advil matches ibuprofen", () => {
  assert.equal(namesMatch("Tylenol", "acetaminophen"), true);
  assert.equal(namesMatch("Advil", "ibuprofen"), true);
  assert.equal(namesMatch("Augmentin", "amoxicillin"), false);
  const sheet = decideSheet(readFileSync("fixtures/tuned/infection-night.txt", "utf8"));
  assert.notEqual(sheet.result.status, "UNREADABLE");
  if (sheet.result.status === "UNREADABLE") return;
  const verdicts = checkBag(sheet.result.plan, ["TYLENOL 500 MG", "AMOXICILLIN 500 MG"]);
  assert.equal(verdicts[0]?.kind, "MATCH");
});

test("pharmacist questions quote conflicts and invent no maximum", () => {
  const decided = decideSheet(`DISCHARGE INSTRUCTIONS
Patient: Sample Adult
Date: 25 Dec 2026

MEDICINES
Paracetamol 500 mg by mouth as needed
Ibuprofen 200 mg by mouth twice daily

CALL THE CLINIC IF
- Fever
`);
  assert.notEqual(decided.result.status, "UNREADABLE");
  if (decided.result.status === "UNREADABLE") return;
  const questions = pharmacistQuestions(decided.result.plan, ["TYLENOL 500 MG", "ADVIL 200 MG"]);
  assert.equal(questions.some((item) => item.id === "two-acetaminophen"), true);
  assert.equal(questions.some((item) => item.id === "two-nsaids"), true);
  assert.equal(questions.some((item) => item.id.startsWith("prn-")), true);
  assert.equal(questions.every((item) => !/\b4000\b|\bmaximum daily\b/i.test(item.body)), true);
});

test("teach-back refuses a missing dose", () => {
  const decided = decideSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  const item = decided.card.find((entry) => entry.heading === "Furosemide");
  assert.ok(item);
  if (!item) return;
  const missed = checkTeachBack(item, "I take furosemide in the morning");
  assert.equal(missed.status, "CLARIFY");
  const matched = checkTeachBack(item, "I take Furosemide 40 mg in the morning");
  assert.equal(matched.status, "MATCHED");
});

test("translated card keeps dose numbers", () => {
  const decided = decideSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  const spanish = translateCard(decided.card, "es");
  assert.equal(spanish.discarded, false);
  assert.equal(spanish.items.some((item) => item.doseLabel === "40 mg"), true);
  assert.equal(spanish.items.some((item) => item.heading === "Alergias" || item.heading === "Allergy"), true);
});

test("transcription lock keeps no dose that is not in the read text", () => {
  const locked = lockTranscription(readFileSync("fixtures/tuned/heart-night.txt", "utf8"), "speech");
  assert.equal(locked.transcription.modelWroteDose, false);
  assert.equal(locked.proof.ok, true);
});

test("pharmacist packet adds no dose", () => {
  const decided = decideSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  const receipt = buildReceipt(decided.result, decided.card, [], null, decided.proof);
  const packet = buildPharmacistPacket(receipt, pharmacistQuestions(decided.result.status === "UNREADABLE" ? { medicines: [], stopped: [], allergies: [], callIf: [], followUp: null, missedDose: null, phone: null, sheetDate: null } : decided.result.plan));
  assert.equal(packet.inventedDose, false);
  assert.match(packet.text, /adds no dose/);
  assert.match(packet.text, /Furosemide 40 mg/);
});

test("unseen table is published and invents no dose", () => {
  const report = runEval();
  assert.equal(report.unseenSheets, 8);
  assert.equal(report.unseenInventedDoses, 0);
  assert.equal(report.unseenFailures.length, 8);
  assert.equal(report.inventedDoses, 0);
});
