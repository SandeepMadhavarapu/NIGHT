import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { checkBag } from "../src/bag.ts";
import { readPhoto, stopOcr } from "../src/ocr.ts";
import { parseSheet } from "../src/sheet.ts";

after(async () => {
  await stopOcr();
});

test("heart sample photo yields the three sheet doses", async () => {
  const photo = await readPhoto(readFileSync("fixtures/photos/heart-sheet.png"));
  const result = parseSheet(photo.text);
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.deepEqual(
    result.plan.medicines.map((item) => `${item.name} ${item.dose.raw}`),
    ["Furosemide 40 mg", "Lisinopril 10 mg", "Metformin 500 mg"],
  );
  assert.match(result.plan.missedDose?.text ?? "", /Do not take two doses/);
});

test("tilted heart photo still yields the three sheet doses", async () => {
  const photo = await readPhoto(readFileSync("fixtures/photos/heart-sheet-tilted.png"));
  const result = parseSheet(photo.text);
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.deepEqual(
    result.plan.medicines.map((item) => `${item.name} ${item.dose.raw}`),
    ["Furosemide 40 mg", "Lisinopril 10 mg", "Metformin 500 mg"],
  );
});

test("dim heart photo still yields the three sheet doses", async () => {
  const photo = await readPhoto(readFileSync("fixtures/photos/heart-sheet-dim.png"));
  const result = parseSheet(photo.text);
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.deepEqual(
    result.plan.medicines.map((item) => `${item.name} ${item.dose.raw}`),
    ["Furosemide 40 mg", "Lisinopril 10 mg", "Metformin 500 mg"],
  );
});

test("unreadable sample photo refuses the card", async () => {
  const photo = await readPhoto(readFileSync("fixtures/photos/unreadable-sheet.png"));
  const result = parseSheet(photo.text);
  assert.equal(result.status, "UNREADABLE");
});

test("sample bottle photos catch the wrong furosemide dose", async () => {
  const sheet = parseSheet(readFileSync("fixtures/tuned/heart-night.txt", "utf8"));
  if (sheet.status === "UNREADABLE") {
    assert.fail("heart sheet should be readable");
    return;
  }
  const labels = [];
  for (const file of [
    "fixtures/photos/furosemide-20.png",
    "fixtures/photos/lisinopril-10.png",
    "fixtures/photos/metformin-500.png",
    "fixtures/photos/ibuprofen-200.png",
  ]) {
    const photo = await readPhoto(readFileSync(file));
    labels.push(photo.text.replace(/\s+/g, " ").trim());
  }
  const verdicts = checkBag(sheet.plan, labels);
  assert.equal(verdicts.find((item) => item.medicineName?.toLowerCase() === "furosemide")?.kind, "DIFFERENT_DOSE");
  assert.equal(verdicts.find((item) => item.medicineName?.toLowerCase() === "ibuprofen")?.kind, "STOPPED");
});
