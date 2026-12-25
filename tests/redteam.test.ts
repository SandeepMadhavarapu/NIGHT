import assert from "node:assert/strict";
import { test } from "node:test";
import { checkBag, summarizeBag } from "../src/bag.ts";
import { buildNightCard } from "../src/card.ts";
import { decideSheet } from "../src/proof.ts";
import { parseSheet } from "../src/sheet.ts";

const header = `DISCHARGE INSTRUCTIONS
Patient: Sample Adult
Date: 24 Dec 2026
`;

function sheet(body: string) {
  return `${header}\n${body}`;
}

test("comma and leading decimals keep the written fraction", () => {
  for (const line of ["Digoxin 0,125 mg once daily", "Digoxin .125 mg once daily", "Digoxin 0.125 mg once daily"]) {
    const decided = decideSheet(sheet(`MEDICINES\n1. ${line}\n`));
    assert.equal(decided.result.status, "READY");
    if (decided.result.status !== "READY") return;
    assert.equal(decided.result.plan.medicines[0]?.dose.value, 0.125);
    assert.equal(decided.card.some((item) => item.doseLabel === "125 mg"), false);
    assert.equal(decided.proof.ok, true);
  }
});

test("slash, en dash, combination, weight, and half doses choose no dose", () => {
  const lines = [
    "Furosemide 20/40 mg once daily",
    "Furosemide 20–40 mg once daily",
    "Amoxicillin-clavulanate 500/125 mg twice daily",
    "Amoxicillin 25 mg/kg twice daily",
    "Digoxin 1/2 of 0.25 mg once daily",
    "Digoxin half of 0.25 mg once daily",
    "Furosemide 20 mg take 2 tablets once daily",
    "Lisinopril 10 mg take 1/2 tablet once daily",
    "Fentanyl 25 mcg patch apply to the skin",
    "Normal saline 100 ml/hr",
    "Furosemide -40 mg once daily",
    "Amoxicillin 5 ml three times daily",
  ];
  for (const line of lines) {
    const result = parseSheet(sheet(`MEDICINES\n1. ${line}\n`));
    assert.notEqual(result.status, "READY");
    if (result.status === "UNREADABLE") {
      assert.equal(result.problems.length > 0, true);
      continue;
    }
    assert.equal(result.plan.medicines.length, 0);
  }
});

test("inline allergy and hold headings withhold the medicine", () => {
  const allergy = parseSheet(sheet(`MEDICINES\nALLERGIES: Penicillin\n1. Amoxicillin 500 mg three times daily\n`));
  assert.equal(allergy.status, "CHECK");
  if (allergy.status !== "CHECK") return;
  assert.equal(allergy.plan.medicines.length, 0);
  assert.equal(allergy.plan.allergies.some((line) => /penicillin/i.test(line.text)), true);
  assert.equal(allergy.plan.allergies.some((line) => /amoxicillin/i.test(line.text)), false);
  assert.equal(buildNightCard(allergy).some((item) => item.body === "The sheet does not list allergies."), false);

  const patient = parseSheet(sheet(`Patient allergies: Penicillin\nMEDICINES\n1. Amoxicillin 500 mg three times daily\n2. Paracetamol 500 mg as needed\n`));
  assert.equal(patient.status, "CHECK");
  if (patient.status !== "CHECK") return;
  assert.equal(patient.plan.medicines.some((item) => /amoxicillin/i.test(item.name)), false);
  assert.equal(patient.plan.allergies.some((line) => /penicillin/i.test(line.text)), true);

  const hold = parseSheet(sheet(`MEDICINES\nHOLD\nWarfarin 5 mg once daily\n`));
  assert.equal(hold.status, "CHECK");
  if (hold.status !== "CHECK") return;
  assert.equal(hold.plan.medicines.some((item) => /warfarin/i.test(item.name)), false);
});

test("common headings and a patient line still build the card", () => {
  for (const heading of ["HOME MEDICATIONS", "CURRENT MEDICINES", "DISCHARGE MEDICATIONS", "NEW PRESCRIPTIONS"]) {
    const result = parseSheet(sheet(`${heading}\n1. Furosemide 40 mg once daily\n`));
    assert.equal(result.status, "READY");
    if (result.status !== "READY") return;
    assert.equal(result.plan.medicines[0]?.dose.raw, "40 mg");
  }
  const bare = parseSheet("Patient: Sample Adult\n1. Furosemide 40 mg once daily\n");
  assert.equal(bare.status, "READY");
});

test("family names, headings, and liquid proof stay literal", () => {
  const clav = parseSheet(sheet(`ALLERGIES\nPenicillin\nMEDICINES\n1. Amoxicillin-clavulanate 500 mg twice daily\n2. Paracetamol 500 mg as needed\n`));
  assert.equal(clav.status, "CHECK");
  if (clav.status !== "CHECK") return;
  assert.equal(clav.plan.medicines.some((item) => /clavulanate/i.test(item.name)), false);

  const sulfa = parseSheet(sheet(`ALLERGIES\nSulfa\nMEDICINES\n1. Trimethoprim-sulfamethoxazole 800 mg twice daily\n2. Paracetamol 500 mg as needed\n`));
  assert.equal(sulfa.status, "CHECK");
  if (sulfa.status !== "CHECK") return;
  assert.equal(sulfa.plan.medicines.some((item) => /sulfamethoxazole/i.test(item.name)), false);

  const liquid = decideSheet(sheet(`MEDICINES\n1. Amoxicillin 250 mg/5 mL\n`));
  assert.equal(liquid.result.status, "READY");
  assert.equal(liquid.proof.ok, true);

  const volume = parseSheet(sheet(`MEDICINES\n1. Amoxicillin 250 mg/5 ml take 5 ml three times daily\n`));
  assert.equal(volume.status, "READY");
});

test("bag checks keep a later wrong dose and read schedule abbreviations", () => {
  const heart = parseSheet(`DISCHARGE INSTRUCTIONS
Patient: Sample Adult A
Date: 24 Dec 2026

MEDICINES
1. Furosemide 40 mg by mouth once daily in the morning
2. Lisinopril 10 mg by mouth once daily
3. Metformin 500 mg by mouth twice daily with meals
`);
  assert.equal(heart.status, "READY");
  if (heart.status !== "READY") return;
  const wrongSecond = checkBag(heart.plan, ["FUROSEMIDE 40 MG", "FUROSEMIDE 20 MG", "LISINOPRIL 10 MG BID", "METFORMIN 500 MG"]);
  assert.equal(wrongSecond[1]?.kind, "DIFFERENT_DOSE");
  assert.equal(wrongSecond[2]?.kind, "SCHEDULE_CONFLICT");
  const wrongFirst = checkBag(heart.plan, ["FUROSEMIDE 20 MG", "FUROSEMIDE 40 MG"]);
  assert.equal(wrongFirst[0]?.kind, "DIFFERENT_DOSE");
  assert.equal(wrongFirst[1]?.kind, "MATCH");

  const named = checkBag(heart.plan, ["MFG TEVA LISINOPRIL 10 MG TABLETS", "FRUSEMIDE 40 MG", "METFORMIN SR 500 MG"]);
  assert.equal(named[0]?.kind, "MATCH");
  assert.equal(named[1]?.kind, "MATCH");
  assert.equal(named[2]?.kind, "MATCH");

  const insulin = parseSheet(sheet(`MEDICINES\n1. Insulin glargine 12 IU under the skin at bedtime\n`));
  assert.equal(insulin.status, "READY");
  if (insulin.status !== "READY") return;
  assert.equal(checkBag(insulin.plan, ["INSULIN GLARGINE 12 IU"])[0]?.kind, "MATCH");

  const pain = parseSheet(sheet(`MEDICINES\n1. Paracetamol 500 mg as needed\n`));
  assert.equal(pain.status, "READY");
  if (pain.status !== "READY") return;
  assert.equal(checkBag(pain.plan, ["TYLENOL 500 MG"])[0]?.kind, "MATCH");
  assert.equal(checkBag(pain.plan, ["ACETAMINOPHEN 500 MG"])[0]?.kind, "MATCH");

  const expired = checkBag(heart.plan, ["FUROSEMIDE 40 MG EXP 01 JAN 2020", "LISINOPRIL 10 MG", "METFORMIN 500 MG"]);
  assert.equal(expired[0]?.kind, "EXPIRED");
  assert.equal(summarizeBag(expired, { sheetStatus: "READY", proofOk: true }).safeToFollowSheet, false);
});

test("restart prefix and thousands doses stay readable", () => {
  const restart = parseSheet(sheet(`MEDICINES\n1. Restart Metformin 500 mg twice daily\n`));
  assert.equal(restart.status, "READY");
  if (restart.status !== "READY") return;
  assert.equal(restart.plan.medicines[0]?.name, "Metformin");

  const thousands = parseSheet(sheet(`MEDICINES\n1. Heparin 5,000 units under the skin twice daily\n`));
  assert.equal(thousands.status, "READY");
  if (thousands.status !== "READY") return;
  assert.equal(thousands.plan.medicines[0]?.dose.value, 5000);

  const doseFirst = parseSheet(sheet(`MEDICINES\n1. 10 mg lisinopril once daily\n`));
  assert.equal(doseFirst.status, "READY");
  if (doseFirst.status !== "READY") return;
  assert.equal(doseFirst.plan.medicines[0]?.dose.raw, "10 mg");

  const units = parseSheet(sheet(`MEDICINES\n1. Insulin glargine 12 U at bedtime\n`));
  assert.equal(units.status, "READY");
  if (units.status !== "READY") return;
  assert.equal(units.plan.medicines[0]?.dose.raw, "12 U");

  const aspirin = parseSheet(sheet(`ALLERGIES\nAspirin\nMEDICINES\n1. Ibuprofen 200 mg as needed\n2. Paracetamol 500 mg as needed\n`));
  assert.equal(aspirin.status, "CHECK");
  if (aspirin.status !== "CHECK") return;
  assert.equal(aspirin.plan.medicines.some((item) => /ibuprofen/i.test(item.name)), false);
});
