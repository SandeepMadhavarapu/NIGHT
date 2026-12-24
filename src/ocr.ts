import { createWorker, type Worker } from "tesseract.js";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { repairOcrText } from "./ocr-clean.ts";

const tessdata = join(dirname(fileURLToPath(import.meta.url)), "..", "tessdata");

let workerPromise: Promise<Worker> | null = null;

async function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = createWorker("eng", 1, {
      langPath: tessdata,
      cachePath: tessdata,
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
  const { data } = await worker.recognize(image);
  return {
    text: photoTextForParser(repairOcrText(data.text)),
    confidence: data.confidence,
  };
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
