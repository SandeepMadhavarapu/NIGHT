import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { decodeBarcode, readBottlePhoto } from "../src/barcode.ts";
import { stopOcr } from "../src/ocr.ts";

after(async () => {
  await stopOcr();
});

test("sample barcode identifies the 20 mg furosemide package", async () => {
  const code = await decodeBarcode(readFileSync("fixtures/photos/barcode-99999000101.png"));
  assert.equal(code, "99999000101");
  const bottle = await readBottlePhoto(readFileSync("fixtures/photos/barcode-99999000101.png"));
  assert.equal(bottle.conflict, false);
  assert.equal(bottle.bottleText, "FUROSEMIDE 20 MG");
  assert.equal(bottle.product?.strength, "20 mg");
});

test("a barcode that disagrees with the printed label chooses no dose", async () => {
  const bottle = await readBottlePhoto(readFileSync("fixtures/photos/barcode-conflict.png"));
  assert.equal(bottle.conflict, true);
  assert.equal(bottle.bottleText, "");
  assert.match(bottle.detail, /disagree/);
  assert.match(bottle.detail, /No dose was chosen/);
});
