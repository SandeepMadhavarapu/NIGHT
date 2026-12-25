import { createServer, type Server } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { checkBagResolved, summarizeBag } from "./src/bag.ts";
import { readBottlePhoto } from "./src/barcode.ts";
import { runEval } from "./src/eval/run.ts";
import { readPhoto } from "./src/ocr.ts";
import { buildPharmacistPacket } from "./src/packet.ts";
import { readPdf } from "./src/pdf.ts";
import { decideSheet, proveBag } from "./src/proof.ts";
import { pharmacistQuestions } from "./src/questions.ts";
import { buildReceipt } from "./src/receipt.ts";
import { buildReconcileBoard } from "./src/reconcile.ts";
import { spokenCard } from "./src/spoken.ts";
import { checkTeachBack } from "./src/teachback.ts";
import { lockTranscription } from "./src/transcribe.ts";
import { translateCard, type CardLanguage } from "./src/translate.ts";

const root = process.cwd();
const web = join(root, "web");
const port = Number(process.env.PORT ?? 4177);
const MAX_BODY = 4 * 1024 * 1024;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 30;
const rateHits = new Map<string, number[]>();

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

export function createApp(): Server {
  return createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);

  try {
    if (req.method === "POST" && url.pathname === "/api/sheet") {
      const body = await readBody(req);
      const text = String(body.text ?? "");
      const source = body.source === "speech" || body.source === "ocr" || body.source === "pdf" ? body.source : "typed";
      const decided = lockTranscription(text, source);
      const questions = decided.result.status === "UNREADABLE" ? [] : pharmacistQuestions(decided.result.plan);
      const receipt = buildReceipt(decided.result, decided.card, [], null, decided.proof);
      json(res, {
        result: decided.result,
        card: decided.card,
        proof: decided.proof,
        transcription: decided.transcription,
        questions,
        receipt,
        packet: buildPharmacistPacket(receipt, questions),
        spoken: spokenCard(decided.card),
      });
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/bag") {
      const body = await readBody(req);
      const sheetText = String(body.sheet ?? "");
      const decided = decideSheet(sheetText);
      if (decided.result.status === "UNREADABLE") {
        json(res, { error: decided.result.reason, verdicts: [], proof: decided.proof }, 400);
        return;
      }
      const bottles = Array.isArray(body.bottles) ? body.bottles.map(String) : [];
      if (bottles.length > 40 || bottles.some((bottle) => bottle.length > 500)) {
        json(res, { error: "The bag list is too large to check.", verdicts: [] }, 400);
        return;
      }
      const verdicts = await checkBagResolved(decided.result.plan, bottles);
      const conflicts = Array.isArray(body.conflicts) ? body.conflicts.slice(0, 20) : [];
      for (const raw of conflicts) {
        if (!raw || typeof raw !== "object") continue;
        const item = raw as Record<string, unknown>;
        const detail = String(item.detail ?? "").slice(0, 500);
        if (!detail) continue;
        verdicts.unshift({
          kind: "LABEL_CONFLICT",
          bottleText: String(item.bottleText ?? "").slice(0, 500),
          medicineName: item.medicineName == null ? null : String(item.medicineName).slice(0, 120),
          sheetLine: null,
          detail,
        });
      }
      const bagProof = proveBag(decided.result.plan, bottles, verdicts);
      const proof = {
        ...decided.proof,
        ok: decided.proof.ok && bagProof.ok,
        checks: [...decided.proof.checks, ...bagProof.checks],
      };
      const summary = summarizeBag(verdicts, { sheetStatus: decided.result.status, proofOk: proof.ok });
      const questions = pharmacistQuestions(decided.result.plan, bottles);
      const receipt = buildReceipt(decided.result, decided.card, verdicts, summary, proof);
      json(res, {
        verdicts,
        summary,
        proof,
        questions,
        board: buildReconcileBoard(decided.result.plan, verdicts),
        receipt,
        packet: buildPharmacistPacket(receipt, questions),
      });
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/ocr") {
      if (!allowRequest(req)) {
        json(res, { error: "Too many reads were sent. Wait a minute and try again." }, 429);
        return;
      }
      const body = await readBody(req);
      const imageBase64 = String(body.imageBase64 ?? "");
      if (!imageBase64) {
        json(res, { error: "No photo was sent." }, 400);
        return;
      }
      const image = Buffer.from(imageBase64, "base64");
      const photo = await readPhoto(image);
      json(res, photo);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/pdf") {
      if (!allowRequest(req)) {
        json(res, { error: "Too many reads were sent. Wait a minute and try again." }, 429);
        return;
      }
      const body = await readBody(req);
      const pdfBase64 = String(body.pdfBase64 ?? "");
      if (!pdfBase64) {
        json(res, { error: "No PDF was sent." }, 400);
        return;
      }
      const pdf = await readPdf(Buffer.from(pdfBase64, "base64"));
      json(res, pdf);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/translate") {
      const body = await readBody(req);
      const language = body.language === "es" || body.language === "hi" || body.language === "pa" ? body.language : "en";
      const decided = lockTranscription(String(body.sheet ?? ""), "typed");
      json(res, translateCard(decided.card, language as CardLanguage));
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/teachback") {
      const body = await readBody(req);
      const decided = lockTranscription(String(body.sheet ?? ""), "typed");
      const lineNumber = Number(body.lineNumber ?? 0);
      const item = decided.card.find((entry) => entry.citation?.lineNumber === lineNumber) ?? decided.card[0];
      if (!item) {
        json(res, { error: "Build a card before the teach-back check." }, 400);
        return;
      }
      json(res, checkTeachBack(item, String(body.explanation ?? "")));
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/bottle-photo") {
      if (!allowRequest(req)) {
        json(res, { error: "Too many reads were sent. Wait a minute and try again." }, 429);
        return;
      }
      const body = await readBody(req);
      const imageBase64 = String(body.imageBase64 ?? "");
      if (!imageBase64) {
        json(res, { error: "No photo was sent." }, 400);
        return;
      }
      const bottle = await readBottlePhoto(Buffer.from(imageBase64, "base64"));
      json(res, bottle);
      return;
    }
  } catch (error) {
    console.error(error);
    if (error instanceof SyntaxError) {
      json(res, { error: "The request body was not valid JSON." }, 400);
      return;
    }
    const message = error instanceof Error ? error.message : "The request could not be read.";
    if (message.includes("too large") || message.includes("PDF")) {
      json(res, { error: message }, 400);
      return;
    }
    json(res, { error: "The page could not be read." }, 500);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/health") {
    json(res, {
      ok: true,
      inventedDose: false,
      rule: "The discharge sheet owns every dose.",
      proof: "Every kept dose must appear on its sheet line as its own number.",
      transcription: "Readers may transcribe. Code still keeps or refuses every dose.",
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/eval") {
    if (!allowRequest(req)) {
      json(res, { error: "Too many reads were sent. Wait a minute and try again." }, 429);
      return;
    }
    json(res, runEval(root));
    return;
  }

  if (req.method === "GET" && url.pathname.startsWith("/fixtures/")) {
    const file = safeFile(root, url.pathname);
    if (!file) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
    return;
  }

  const pathName = url.pathname === "/" ? "/index.html" : url.pathname;
  const file = safeFile(web, pathName);
  if (!file) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
  res.end(readFileSync(file));
  });
}

const app = createApp();
export default app;

const invoked = process.argv[1] ? resolve(process.argv[1]) : "";
if (!process.env.VERCEL && (invoked.endsWith("server.ts") || invoked.endsWith("server.js"))) {
  app.listen(port, "0.0.0.0", () => {
    console.log(`First Night listening on http://127.0.0.1:${port}`);
  });
}

function allowRequest(req: import("node:http").IncomingMessage): boolean {
  const key = String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "local").split(",")[0]?.trim() || "local";
  const now = Date.now();
  const recent = (rateHits.get(key) ?? []).filter((stamp) => now - stamp < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    rateHits.set(key, recent);
    return false;
  }
  recent.push(now);
  rateHits.set(key, recent);
  return true;
}

function json(res: import("node:http").ServerResponse, body: unknown, status = 200) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function readBody(req: import("node:http").IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += (chunk as Buffer).length;
      if (size > MAX_BODY) {
        reject(new Error("The photo is too large."));
        req.destroy();
        return;
      }
      chunks.push(chunk as Buffer);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") as Record<string, unknown>);
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function safeFile(base: string, requestPath: string): string | null {
  const cleaned = normalize(requestPath).replace(/^[/\\]+/, "");
  if (!cleaned || cleaned.split(/[/\\]/).includes("..")) return null;
  const file = join(base, cleaned);
  if (!file.startsWith(base)) return null;
  if (!existsSync(file)) return null;
  return file;
}
