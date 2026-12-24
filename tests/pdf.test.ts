import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { stopOcr } from "../src/ocr.ts";
import { readPdf } from "../src/pdf.ts";
import { parseSheet } from "../src/sheet.ts";

after(async () => {
  await stopOcr();
});

test("heart sample PDF yields the three sheet doses", async () => {
  const pdf = await readPdf(readFileSync("fixtures/pdfs/heart-night.pdf"));
  assert.equal(pdf.source, "pdf-text");
  const result = parseSheet(pdf.text);
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.deepEqual(
    result.plan.medicines.map((item) => `${item.name} ${item.dose.raw}`),
    ["Furosemide 40 mg", "Lisinopril 10 mg", "Metformin 500 mg"],
  );
});

test("scanned heart PDF falls back to OCR and keeps the sheet doses", async () => {
  const pdf = await readPdf(readFileSync("fixtures/pdfs/heart-sheet-scan.pdf"));
  assert.equal(pdf.source, "pdf-ocr");
  const result = parseSheet(pdf.text);
  assert.equal(result.status, "READY");
  if (result.status !== "READY") return;
  assert.deepEqual(
    result.plan.medicines.map((item) => `${item.name} ${item.dose.raw}`),
    ["Furosemide 40 mg", "Lisinopril 10 mg", "Metformin 500 mg"],
  );
});
