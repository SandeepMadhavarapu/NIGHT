import assert from "node:assert/strict";
import { test } from "node:test";
import { repairOcrText } from "../src/ocr-clean.ts";
import { quotedTiming } from "../src/timing.ts";

test("OCR repair joins a split unit and does not invent a dose", () => {
  const cleaned = repairOcrText("Furosemide 40 m g once daily");
  assert.equal(cleaned, "Furosemide 40 mg once daily");
  assert.equal(cleaned.includes("80"), false);
  assert.equal(repairOcrText("Digoxin 0,125 mg"), "Digoxin 0.125 mg");
  assert.equal(repairOcrText("Digoxin .125 mg"), "Digoxin 0.125 mg");
  assert.equal(repairOcrText("Furosemide 20/40 mg"), "Furosemide 20/40 mg");
});

test("timing is copied only when the phrase is on the line", () => {
  assert.equal(quotedTiming("Furosemide 40 mg by mouth once daily in the morning"), "once daily in the morning");
  assert.equal(quotedTiming("Lisinopril as directed"), null);
});
