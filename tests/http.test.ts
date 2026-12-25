import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import type { Server } from "node:http";
import { createApp } from "../server.ts";
import { stopOcr } from "../src/ocr.ts";

const port = 4188;
const base = `http://127.0.0.1:${port}`;
let server: Server | null = null;

before(async () => {
  server = createApp();
  await new Promise<void>((resolve) => {
    server?.listen(port, "127.0.0.1", () => resolve());
  });
});

after(async () => {
  await stopOcr();
  await new Promise<void>((resolve, reject) => {
    if (!server) {
      resolve();
      return;
    }
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test("home page and heart fixture are served", async () => {
  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.match(html, /First Night/);
  assert.match(html, /Photograph the sheet/);
  assert.match(html, /Upload a sheet or PDF/);
  assert.match(html, /Read the card aloud/);
  assert.match(html, /AI reads the page/);
  assert.match(html, /Accuracy score/);
  assert.doesNotMatch(html, /judge demo/i);
  assert.doesNotMatch(html, /Run the judge demo/);
  const fixture = await fetch(`${base}/fixtures/tuned/heart-night.txt`);
  assert.equal(fixture.status, 200);
  assert.match(await fixture.text(), /Furosemide 40 mg/);
  const photo = await fetch(`${base}/fixtures/photos/heart-sheet.png`);
  assert.equal(photo.status, 200);
  assert.equal(photo.headers.get("content-type"), "image/png");
});

test("sheet API builds a night card from the heart sample", async () => {
  const text = readFileSync("fixtures/tuned/heart-night.txt", "utf8");
  const response = await fetch(`${base}/api/sheet`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
  });
  const data = await response.json();
  assert.equal(data.result.status, "READY");
  assert.equal(data.proof.ok, true);
  assert.equal(data.proof.inventedDose, false);
  assert.equal(data.card.some((item: { body: string }) => item.body.includes("Furosemide 40 mg")), true);
  assert.match(data.spoken, /Furosemide 40 mg/);
  assert.equal(data.spoken.includes("20 mg"), false);
});

test("unreadable sheet API refuses the card", async () => {
  const response = await fetch(`${base}/api/sheet`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: "xx 12\n??" }),
  });
  const data = await response.json();
  assert.equal(data.result.status, "UNREADABLE");
  assert.equal(data.card[0].heading, "Card not built");
});

test("bag API flags the wrong furosemide dose", async () => {
  const sheet = readFileSync("fixtures/tuned/heart-night.txt", "utf8");
  const response = await fetch(`${base}/api/bag`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      sheet,
      bottles: ["FUROSEMIDE 20 MG tablets", "LISINOPRIL 10 MG", "METFORMIN 500 MG"],
    }),
  });
  const data = await response.json();
  assert.equal(data.verdicts[0].kind, "DIFFERENT_DOSE");
  assert.equal(data.board[0].sheetDose, "40 mg");
  assert.equal(data.board[0].kind, "DIFFERENT_DOSE");
});

test("bag API can name a label conflict from the two bottle readings", async () => {
  const sheet = readFileSync("fixtures/tuned/heart-night.txt", "utf8");
  const response = await fetch(`${base}/api/bag`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      sheet,
      bottles: ["LISINOPRIL 10 MG", "METFORMIN 500 MG"],
      conflicts: [
        {
          detail: "The barcode names Furosemide 20 mg. The printed label reads Furosemide 40 mg. The two readings disagree. No dose was chosen.",
          bottleText: "FUROSEMIDE 40 MG",
          medicineName: "Furosemide",
        },
      ],
    }),
  });
  const data = await response.json();
  assert.equal(data.verdicts[0].kind, "LABEL_CONFLICT");
  assert.equal(data.summary.labelConflict, 1);
  assert.equal(data.summary.safeToFollowSheet, false);
  assert.equal(data.proof.ok, true);
});

test("eval API reports zero invented doses", async () => {
  const response = await fetch(`${base}/api/eval`);
  const report = await response.json();
  assert.equal(report.inventedMedicines, 0);
  assert.equal(report.inventedDoses, 0);
  assert.deepEqual(report.failures, []);
});

test("OCR API reads the heart sample photo", async () => {
  const imageBase64 = readFileSync("fixtures/photos/heart-sheet.png").toString("base64");
  const response = await fetch(`${base}/api/ocr`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ imageBase64 }),
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.text, /Furosemide 40 mg/);
  assert.match(data.text, /Lisinopril 10 mg/);
  assert.match(data.text, /Metformin 500 mg/);
});

test("PDF API reads the heart sample PDF", async () => {
  const pdfBase64 = readFileSync("fixtures/pdfs/heart-night.pdf").toString("base64");
  const response = await fetch(`${base}/api/pdf`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pdfBase64 }),
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.source, "pdf-text");
  assert.match(data.text, /Furosemide 40 mg/);
});

test("bottle photo API reads a sample barcode without choosing a sheet dose", async () => {
  const imageBase64 = readFileSync("fixtures/photos/barcode-99999000101.png").toString("base64");
  const response = await fetch(`${base}/api/bottle-photo`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ imageBase64 }),
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.bottleText, "FUROSEMIDE 20 MG");
  assert.equal(data.conflict, false);
});

test("path traversal outside fixtures is refused", async () => {
  const response = await fetch(`${base}/fixtures/../package.json`);
  assert.equal(response.status, 404);
});
