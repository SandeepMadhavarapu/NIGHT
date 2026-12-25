import type { PharmacistQuestion } from "./questions.ts";
import type { DecisionReceipt } from "./receipt.ts";

export function buildPharmacistPacket(
  receipt: DecisionReceipt,
  questions: PharmacistQuestion[],
): { title: string; inventedDose: boolean; text: string } {
  const lines = [
    "First Night pharmacist packet",
    "The discharge sheet owns every dose. This packet adds no dose, diagnosis, or replacement medicine.",
    "",
    `Sheet status: ${receipt.sheetStatus}`,
    `Proof ok: ${receipt.proofOk ? "yes" : "no"}`,
    `Invented dose: ${receipt.inventedDose ? "yes" : "no"}`,
    "",
    "Quoted lines",
    ...receipt.quotedLines.map((item) => `- ${item.heading}: ${item.body}${item.lineNumber ? ` (sheet line ${item.lineNumber})` : ""}`),
    "",
    "Refused lines",
    ...(receipt.refusedLines.length
      ? receipt.refusedLines.map((item) => `- Line ${item.lineNumber}: ${item.text} — ${item.reason}`)
      : ["- None"]),
    "",
    "Bag verdicts",
    ...(receipt.bag.length ? receipt.bag.map((item) => `- ${item.kind}: ${item.detail}`) : ["- No bag check yet"]),
    "",
    "Questions for the pharmacist",
    ...(questions.length
      ? questions.flatMap((item) => [`- ${item.body}`, ...item.quotes.map((quote) => `  Quoted: ${quote}`)])
      : ["- None from the current sheet and bag"]),
  ];
  return {
    title: "First Night pharmacist packet",
    inventedDose: receipt.inventedDose,
    text: lines.join("\n"),
  };
}
