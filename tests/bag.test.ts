import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkBag } from "../src/bag.ts";
import { parseBottle } from "../src/bottle.ts";
import { parseSheet } from "../src/sheet.ts";

const heart = parseSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
const copd = parseSheet(readFileSync("fixtures/held-out/copd-night.txt", "utf8"));

test("bottle parser reads name and dose", () => {
  const bottle = parseBottle("FUROSEMIDE 20 MG tablets");
  assert.equal("unreadable" in bottle, false);
  if ("unreadable" in bottle) return;
  assert.equal(bottle.name, "FUROSEMIDE");
  assert.equal(bottle.dose?.raw, "20 mg");
});

test("wrong bottle dose is different, matching bottles match, foreign bottle is not on the sheet", () => {
  if (heart.status === "UNREADABLE") {
    assert.fail("heart sheet should be readable");
    return;
  }
  const verdicts = checkBag(heart.plan, [
    "FUROSEMIDE 20 MG tablets",
    "LISINOPRIL 10 MG",
    "METFORMIN 500 MG",
    "IBUPROFEN 200 MG",
  ]);
  assert.equal(verdicts.find((item) => item.medicineName?.toLowerCase() === "furosemide")?.kind, "DIFFERENT_DOSE");
  assert.equal(verdicts.find((item) => item.medicineName?.toLowerCase() === "lisinopril")?.kind, "MATCH");
  assert.equal(verdicts.find((item) => item.medicineName?.toLowerCase() === "ibuprofen")?.kind, "STOPPED");
  assert.equal(verdicts.some((item) => item.kind === "MISSING_FROM_BAG"), false);
});

test("a missing bottle is reported from the sheet, not invented", () => {
  if (heart.status === "UNREADABLE") {
    assert.fail("heart sheet should be readable");
    return;
  }
  const verdicts = checkBag(heart.plan, ["LISINOPRIL 10 MG"]);
  const missing = verdicts.filter((item) => item.kind === "MISSING_FROM_BAG").map((item) => item.medicineName);
  assert.deepEqual(missing.sort(), ["Furosemide", "Metformin"]);
});

test("a bottle with a name and no dose stays unread", () => {
  if (heart.status === "UNREADABLE") {
    assert.fail("heart sheet should be readable");
    return;
  }
  const verdicts = checkBag(heart.plan, ["FUROSEMIDE tablets"]);
  assert.equal(verdicts[0].kind, "DOSE_UNREADABLE");
});

test("unreadable bottle text is refused", () => {
  if (heart.status === "UNREADABLE") {
    assert.fail("heart sheet should be readable");
    return;
  }
  const verdicts = checkBag(heart.plan, ["??"]);
  assert.equal(verdicts[0].kind, "UNREADABLE");
});

test("40 milligrams matches 40 mg", () => {
  if (heart.status === "UNREADABLE") {
    assert.fail("heart sheet should be readable");
    return;
  }
  const verdicts = checkBag(heart.plan, ["Furosemide 40 milligrams"]);
  assert.equal(verdicts[0].kind, "MATCH");
});

test("mcg on the bottle does not match mg on the sheet", () => {
  if (copd.status === "UNREADABLE") {
    assert.fail("COPD sheet should be readable");
    return;
  }
  const verdicts = checkBag(copd.plan, ["Prednisolone 20 mcg"]);
  assert.equal(verdicts[0].kind, "DIFFERENT_DOSE");
});

test("a duplicate bottle is named and does not add a second dose", () => {
  if (heart.status === "UNREADABLE") {
    assert.fail("heart sheet should be readable");
    return;
  }
  const verdicts = checkBag(heart.plan, ["LISINOPRIL 10 MG", "LISINOPRIL 10 MG"]);
  assert.equal(verdicts[0].kind, "MATCH");
  assert.equal(verdicts[1].kind, "DUPLICATE");
});

test("an allergy line blocks a matching bottle", () => {
  const allergy = parseSheet(readFileSync("fixtures/held-out/allergy-night.txt", "utf8"));
  assert.equal(allergy.status, "READY");
  if (allergy.status !== "READY") return;
  const verdicts = checkBag(allergy.plan, ["PENICILLIN 500 MG", "CEPHALEXIN 500 MG"]);
  assert.equal(verdicts[0].kind, "ALLERGY_CONFLICT");
  assert.equal(verdicts[1].kind, "MATCH");
});

test("a CHECK sheet still checks bottles against the medicines that were kept", () => {
  const incomplete = parseSheet(readFileSync("fixtures/held-out/incomplete-dose.txt", "utf8"));
  assert.equal(incomplete.status, "CHECK");
  if (incomplete.status !== "CHECK") return;
  const verdicts = checkBag(incomplete.plan, ["LISINOPRIL 10 MG", "FUROSEMIDE 40 MG"]);
  assert.equal(verdicts.find((item) => item.medicineName?.toLowerCase() === "lisinopril")?.kind, "NOT_ON_SHEET");
  assert.equal(verdicts.find((item) => item.medicineName?.toLowerCase() === "furosemide")?.kind, "MATCH");
});
