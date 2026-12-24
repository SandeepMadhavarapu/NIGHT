import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import bwipjs from "bwip-js";
import sharp from "sharp";
import { sampleProducts } from "../src/ndc.ts";
import { writeTextPdf } from "./write-text-pdf.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const photos = join(root, "fixtures", "photos");
const pdfs = join(root, "fixtures", "pdfs");

mkdirSync(photos, { recursive: true });
mkdirSync(pdfs, { recursive: true });

writeFileSync(join(pdfs, "heart-night.pdf"), writeTextPdf(readFileSync(join(root, "fixtures/tuned/heart-night.txt"), "utf8")));

const heartSheet = sharp(join(photos, "heart-sheet.png"));
const heartMeta = await heartSheet.metadata();
await sharp(join(photos, "heart-sheet.png"))
  .extend({
    top: 80,
    bottom: 80,
    left: 80,
    right: 80,
    background: "#ffffff",
  })
  .rotate(8, { background: "#ffffff" })
  .png()
  .toFile(join(photos, "heart-sheet-tilted.png"));
console.log("heart sheet", heartMeta.width, heartMeta.height);

await sharp(join(photos, "heart-sheet.png"))
  .modulate({ brightness: 0.62 })
  .linear(0.85, 18)
  .png()
  .toFile(join(photos, "heart-sheet-dim.png"));

for (const product of sampleProducts()) {
  const barcode = await bwipjs.toBuffer({
    bcid: "code128",
    text: product.code,
    scale: 4,
    height: 18,
    includetext: true,
    paddingwidth: 18,
    paddingheight: 18,
    backgroundcolor: "FFFFFF",
  });
  const label = await sharp({
    create: { width: 900, height: 220, channels: 3, background: "#ffffff" },
  })
    .composite([
      {
        input: Buffer.from(
          `<svg width="900" height="220"><rect x="16" y="16" width="868" height="188" fill="none" stroke="black" stroke-width="4"/><text x="48" y="120" font-size="42" font-family="Liberation Sans, Arial" font-weight="700">${product.bottleText}</text></svg>`,
        ),
        top: 0,
        left: 0,
      },
    ])
    .png()
    .toBuffer();
  const stacked = await sharp({
    create: { width: 900, height: 520, channels: 3, background: "#ffffff" },
  })
    .composite([
      { input: label, top: 0, left: 0 },
      { input: await sharp(barcode).resize({ width: 520 }).png().toBuffer(), top: 250, left: 40 },
    ])
    .png()
    .toBuffer();
  writeFileSync(join(photos, `barcode-${product.code}.png`), stacked);
}

const conflictBarcode = await bwipjs.toBuffer({
  bcid: "code128",
  text: "99999000101",
  scale: 4,
  height: 18,
  includetext: true,
  paddingwidth: 18,
  paddingheight: 18,
  backgroundcolor: "FFFFFF",
});
const conflictLabel = await sharp({
  create: { width: 900, height: 220, channels: 3, background: "#ffffff" },
})
  .composite([
    {
      input: Buffer.from(
        `<svg width="900" height="220"><rect x="16" y="16" width="868" height="188" fill="none" stroke="black" stroke-width="4"/><text x="48" y="120" font-size="42" font-family="Liberation Sans, Arial" font-weight="700">FUROSEMIDE 40 MG</text></svg>`,
      ),
      top: 0,
      left: 0,
    },
  ])
  .png()
  .toBuffer();
await sharp({
  create: { width: 900, height: 520, channels: 3, background: "#ffffff" },
})
  .composite([
    { input: conflictLabel, top: 0, left: 0 },
    { input: await sharp(conflictBarcode).resize({ width: 520 }).png().toBuffer(), top: 250, left: 40 },
  ])
  .png()
  .toFile(join(photos, "barcode-conflict.png"));

console.log("wrote upgrade fixtures");
