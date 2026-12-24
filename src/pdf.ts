import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { createCanvas } from "@napi-rs/canvas";
import { getDocument, GlobalWorkerOptions, type PDFPageProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import { readPhoto } from "./ocr.ts";

const require = createRequire(import.meta.url);
GlobalWorkerOptions.workerSrc = pathToFileURL(require.resolve("pdfjs-dist/legacy/build/pdf.worker.mjs")).href;

export type PdfRead = {
  text: string;
  pages: number;
  source: "pdf-text" | "pdf-ocr";
  confidence: number | null;
};

export async function readPdf(pdf: Buffer): Promise<PdfRead> {
  if (pdf.length < 8 || pdf.subarray(0, 4).toString("utf8") !== "%PDF") {
    throw new Error("The file is not a PDF.");
  }

  const doc = await getDocument({
    data: new Uint8Array(pdf),
    useSystemFonts: true,
    isEvalSupported: false,
    verbosity: 0,
  }).promise;

  const pageTexts: string[] = [];
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();
    pageTexts.push(linesFromTextContent(content.items));
  }

  const text = pageTexts.join("\n\n").trim();
  const letters = text.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 24) {
    return { text, pages: doc.numPages, source: "pdf-text", confidence: null };
  }

  const ocrPages: string[] = [];
  let confidenceTotal = 0;
  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const image = await renderPage(page);
    const photo = await readPhoto(image);
    ocrPages.push(photo.text);
    confidenceTotal += photo.confidence;
  }

  return {
    text: ocrPages.join("\n\n").trim(),
    pages: doc.numPages,
    source: "pdf-ocr",
    confidence: doc.numPages ? confidenceTotal / doc.numPages : 0,
  };
}

function linesFromTextContent(items: unknown[]): string {
  const rows = new Map<number, Array<{ x: number; str: string }>>();
  for (const item of items) {
    if (!item || typeof item !== "object" || !("str" in item) || !("transform" in item)) continue;
    const str = String((item as { str: unknown }).str ?? "");
    const transform = (item as { transform: unknown }).transform;
    if (!str.trim() || !Array.isArray(transform) || transform.length < 6) continue;
    const y = Math.round(Number(transform[5]));
    const x = Number(transform[4]);
    const row = rows.get(y) ?? [];
    row.push({ x, str });
    rows.set(y, row);
  }
  return [...rows.entries()]
    .sort((left, right) => right[0] - left[0])
    .map(([, parts]) =>
      parts
        .sort((left, right) => left.x - right.x)
        .map((part) => part.str)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean)
    .join("\n");
}

async function renderPage(page: PDFPageProxy): Promise<Buffer> {
  const viewport = page.getViewport({ scale: 2 });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const context = canvas.getContext("2d");
  await page.render({
    canvas: canvas as unknown as HTMLCanvasElement,
    canvasContext: context as unknown as CanvasRenderingContext2D,
    viewport,
  }).promise;
  return canvas.toBuffer("image/png");
}
