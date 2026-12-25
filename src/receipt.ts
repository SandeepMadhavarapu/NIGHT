import type { DecisionProof } from "./proof.ts";
import type { BagSummary, BagVerdict, NightCardItem, SheetResult } from "./types.ts";

export type DecisionReceipt = {
  rule: string;
  sheetStatus: SheetResult["status"];
  sheetFingerprint: string | null;
  proofOk: boolean;
  quotedLines: Array<{ heading: string; body: string; lineNumber: number | null }>;
  refusedLines: Array<{ lineNumber: number; text: string; reason: string }>;
  bag: Array<{ kind: string; detail: string; lineNumber: number | null }>;
  summary: BagSummary | null;
  inventedDose: boolean;
};

export function buildReceipt(
  result: SheetResult,
  card: NightCardItem[],
  verdicts: BagVerdict[] = [],
  summary: BagSummary | null = null,
  proof: DecisionProof | null = null,
): DecisionReceipt {
  return {
    rule: "The discharge sheet owns every dose. Code compares the bag to that sheet. No dose is invented.",
    sheetStatus: result.status,
    sheetFingerprint: proof?.sheetFingerprint ?? null,
    proofOk: proof?.ok ?? false,
    quotedLines: card.map((item) => ({
      heading: item.heading,
      body: item.body,
      lineNumber: item.citation?.lineNumber ?? null,
    })),
    refusedLines: result.problems.map((problem) => ({
      lineNumber: problem.lineNumber,
      text: problem.text,
      reason: problem.reason,
    })),
    bag: verdicts.map((item) => ({
      kind: item.kind,
      detail: item.detail,
      lineNumber: item.sheetLine?.lineNumber ?? null,
    })),
    summary,
    inventedDose: proof?.inventedDose ?? false,
  };
}
