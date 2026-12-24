import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { checkBag } from "../src/bag.ts";
import { parseExpiry, parseFlexibleDate, parseSheetDate } from "../src/dates.ts";
import { buildReceipt } from "../src/receipt.ts";
import { buildNightCard } from "../src/card.ts";
import { parseSheet } from "../src/sheet.ts";

test("brand names on the held-out sheet stay as written", () => {
  const result = parseSheet(readFileSync("fixtures/held-out/brand-night.txt", "utf8"));
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.deepEqual(
    result.plan.medicines.map((item) => `${item.name} ${item.dose.raw}`),
    ["Lasix 40 mg", "Glucophage 500 mg"],
  );
});

test("a generic bottle matches a brand name on the sheet without changing the dose", () => {
  const sheet = parseSheet(readFileSync("fixtures/held-out/brand-night.txt", "utf8"));
  assert.equal(sheet.status, "READY");
  if (sheet.status !== "READY") return;
  const verdicts = checkBag(sheet.plan, ["FUROSEMIDE 40 MG", "METFORMIN 500 MG"]);
  assert.equal(verdicts[0].kind, "MATCH");
  assert.equal(verdicts[1].kind, "MATCH");
  assert.equal(verdicts[0].sheetLine?.text.includes("Lasix 40 mg"), true);
});

test("a brand bottle with the wrong dose stays a different dose", () => {
  const sheet = parseSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  if (sheet.status === "UNREADABLE") {
    assert.fail("heart sheet should be readable");
    return;
  }
  const verdicts = checkBag(sheet.plan, ["LASIX 20 MG"]);
  assert.equal(verdicts[0].kind, "DIFFERENT_DOSE");
  assert.match(verdicts[0].detail, /20 mg/);
  assert.match(verdicts[0].detail, /40 mg/);
});

test("an expired bottle is named and does not become a match", () => {
  const sheet = parseSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  if (sheet.status === "UNREADABLE") {
    assert.fail("heart sheet should be readable");
    return;
  }
  const verdicts = checkBag(sheet.plan, ["FUROSEMIDE 40 MG EXP 01/2026"]);
  assert.equal(verdicts[0].kind, "EXPIRED");
  assert.equal(verdicts.some((item) => item.kind === "MATCH" && item.medicineName === "Furosemide"), false);
  assert.equal(verdicts.some((item) => item.kind === "MISSING_FROM_BAG" && item.medicineName === "Furosemide"), false);
});

test("sheet date and expiry parsing stay literal", () => {
  const date = parseSheetDate(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  assert.equal(date?.text, "Date: 24 Dec 2026");
  assert.equal(parseFlexibleDate("24 Dec 2026")?.toISOString().startsWith("2026-12-24"), true);
  assert.equal(parseExpiry("FUROSEMIDE 40 MG EXP 01/2026")?.toISOString().startsWith("2026-01-31"), true);
});

test("decision receipt quotes the sheet and invents no dose", () => {
  const result = parseSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  const card = buildNightCard(result);
  const receipt = buildReceipt(result, card);
  assert.equal(receipt.inventedDose, false);
  assert.equal(receipt.quotedLines.some((item) => item.body.includes("Furosemide 40 mg")), true);
  assert.equal(receipt.quotedLines.some((item) => item.body.includes("80 mg")), false);
});
