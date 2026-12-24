import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildNightCard, cardQuotesOnlySheet } from "../src/card.ts";
import { parseSheet } from "../src/sheet.ts";

const heart = readFileSync("fixtures/tuned/heart-night.txt", "utf8");

test("heart sheet yields three quoted medicines and no invented dose", () => {
  const result = parseSheet(heart);
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.deepEqual(
    result.plan.medicines.map((item) => `${item.name} ${item.dose.raw}`),
    ["Furosemide 40 mg", "Lisinopril 10 mg", "Metformin 500 mg"],
  );
  for (const medicine of result.plan.medicines) {
    assert.match(medicine.source.text, new RegExp(medicine.name));
    assert.match(medicine.source.text, new RegExp(String(medicine.dose.value)));
    assert.equal(medicine.source.text.includes("80 mg"), false);
  }
});

test("call-if lines stay verbatim", () => {
  const result = parseSheet(heart);
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.deepEqual(
    result.plan.callIf.map((line) => line.text),
    [
      "Weight gain of 2 kg or more in one day",
      "Shortness of breath at rest",
      "Chest pain",
    ],
  );
});

test("infection sample keeps both medicines and the missed-dose line", () => {
  const result = parseSheet(readFileSync("fixtures/tuned/infection-night.txt", "utf8"));
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.deepEqual(
    result.plan.medicines.map((item) => `${item.name} ${item.dose.raw}`),
    ["Amoxicillin 500 mg", "Paracetamol 500 mg"],
  );
  assert.equal(result.plan.callIf.length, 3);
  assert.match(result.plan.missedDose?.text ?? "", /amoxicillin dose is missed/);
});

test("a medicine line with no dose is not guessed", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/incomplete-dose.txt", "utf8"));
  assert.equal(result.status, "CHECK");
  if (result.status !== "CHECK") return;
  assert.equal(result.plan.medicines.some((item) => item.name === "Lisinopril"), false);
  assert.equal(result.problems.length, 1);
  assert.match(result.problems[0].text, /Lisinopril as directed/);
  const card = buildNightCard(result);
  assert.equal(card.some((item) => item.body.includes("Lisinopril 10 mg")), false);
});

test("an unreadable page refuses the card", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/unreadable.txt", "utf8"));
  assert.equal(result.status, "UNREADABLE");
  const card = buildNightCard(result);
  assert.equal(card[0].heading, "Card not built");
});

test("an empty page refuses the card", () => {
  const result = parseSheet("");
  assert.equal(result.status, "UNREADABLE");
  assert.match(result.status === "UNREADABLE" ? result.reason : "", /no readable text/);
});

test("a sheet with no missed-dose line says the sheet is silent", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/no-missed-dose.txt", "utf8"));
  assert.equal(result.status, "READY");
  const card = buildNightCard(result);
  const missed = card.find((item) => item.heading === "Missed dose");
  assert.equal(missed?.body, "The sheet does not say what to do if a dose is missed.");
});

test("night card quotes only lines from the sheet", () => {
  const result = parseSheet(heart);
  const card = buildNightCard(result);
  assert.equal(cardQuotesOnlySheet(result, card), true);
  assert.equal(card.some((item) => item.body.includes("80 mg")), false);
  for (const item of card) {
    if (item.citation) assert.equal(item.body, item.citation.text);
  }
});

test("held-out COPD sheet parses mcg and mg without rewriting units", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/copd-night.txt", "utf8"));
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.deepEqual(
    result.plan.medicines.map((item) => item.dose.raw),
    ["18 mcg", "20 mg", "100 mcg"],
  );
  assert.equal(result.plan.callIf.length, 3);
  assert.match(result.plan.followUp?.text ?? "", /Lung clinic/);
});

test("held-out spelled units keep the source line and a normalized dose", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/spelled-units.txt", "utf8"));
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.deepEqual(
    result.plan.medicines.map((item) => `${item.name} ${item.dose.raw}`),
    ["Warfarin 5 mg", "Insulin glargine 12 unit"],
  );
  assert.match(result.plan.medicines[0].source.text, /5 milligrams/);
  assert.match(result.plan.medicines[1].source.text, /12 units/);
});

test("duplicate medicine names do not create a second dose", () => {
  const result = parseSheet(`MEDICINES
Furosemide 40 mg once daily
Furosemide 80 mg once daily
Lisinopril 10 mg once daily
`);
  assert.equal(result.status, "CHECK");
  if (result.status !== "CHECK") return;
  assert.deepEqual(
    result.plan.medicines.map((item) => `${item.name} ${item.dose.raw}`),
    ["Lisinopril 10 mg"],
  );
  assert.equal(result.plan.medicines.some((item) => item.dose.raw === "40 mg" || item.dose.raw === "80 mg"), false);
});

test("timing chips quote words that are already on the sheet line", () => {
  const result = parseSheet(heart);
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.equal(result.plan.medicines[0].timing, "once daily in the morning");
  assert.equal(result.plan.medicines[2].timing, "twice daily with meals");
  const card = buildNightCard(result);
  assert.equal(cardQuotesOnlySheet(result, card), true);
});

test("held-out allergy sheet quotes the allergy line and invents no penicillin dose", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/allergy-night.txt", "utf8"));
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.deepEqual(
    result.plan.allergies.map((line) => line.text),
    ["Penicillin"],
  );
  assert.equal(result.plan.medicines.some((item) => /penicillin/i.test(item.name)), false);
  const card = buildNightCard(result);
  assert.equal(card.some((item) => item.kind === "allergy" && item.body === "Penicillin"), true);
});

test("a dose with no unit is left off the card", () => {
  const result = parseSheet(`MEDICINES
Furosemide 40 once daily
Lisinopril 10 mg once daily
`);
  assert.equal(result.status, "CHECK");
  if (result.status !== "CHECK") return;
  assert.deepEqual(
    result.plan.medicines.map((item) => item.name),
    ["Lisinopril"],
  );
});
