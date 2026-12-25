import { createWorker, type Worker } from "tesseract.js";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseBottle } from "./bottle.ts";
import { repairOcrText } from "./ocr-clean.ts";
import { preprocessPhoto } from "./preprocess.ts";
import { decideSheet } from "./proof.ts";

const besideSource = join(dirname(fileURLToPath(import.meta.url)), "..", "tessdata");
const tessdata = existsSync(join(besideSource, "eng.traineddata")) ? besideSource : join(process.cwd(), "tessdata");

let workerPromise: Promise<Worker> | null = null;

async function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = createWorker("eng", 1, {
      langPath: tessdata,
      cachePath: process.env.VERCEL ? tmpdir() : tessdata,
      gzip: false,
    });
  }
  return workerPromise;
}

export async function readPhoto(image: Buffer): Promise<{ text: string; confidence: number }> {
  if (image.length < 32) {
    return { text: "", confidence: 0 };
  }
  const worker = await getWorker();
  const original = await recognize(worker, image);
  const prepared = await preprocessPhoto(image);
  const cleaned = prepared.equals(image) ? original : await recognize(worker, prepared);
  return scoreRead(cleaned) >= scoreRead(original) ? cleaned : original;
}

async function recognize(worker: Worker, image: Buffer): Promise<{ text: string; confidence: number }> {
  const { data } = await worker.recognize(image);
  return {
    text: photoTextForParser(repairOcrText(data.text)),
    confidence: data.confidence,
  };
}

function scoreRead(photo: { text: string; confidence: number }): number {
  const sheet = decideSheet(photo.text).result;
  const bottle = parseBottle(photo.text.replace(/\s+/g, " "));
  let score = photo.confidence + Math.min(photo.text.length, 240);
  if (sheet.status === "READY") score += 1000 + sheet.plan.medicines.length * 20;
  if (sheet.status === "CHECK") score += 500 + sheet.plan.medicines.length * 20;
  if (!("unreadable" in bottle) && bottle.dose) score += 200;
  return score;
}

export function photoTextForParser(text: string): string {
  return text
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
}

export async function stopOcr(): Promise<void> {
  if (!workerPromise) return;
  const worker = await workerPromise;
  workerPromise = null;
  await worker.terminate();
}
