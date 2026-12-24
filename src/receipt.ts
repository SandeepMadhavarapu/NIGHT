import type { BagSummary, BagVerdict, NightCardItem, SheetResult } from "./types.ts";

export type DecisionReceipt = {
  rule: string;
  sheetStatus: SheetResult["status"];
  quotedLines: Array<{ heading: string; body: string; lineNumber: number | null }>;
  bag: Array<{ kind: string; detail: string; lineNumber: number | null }>;
  summary: BagSummary | null;
  inventedDose: false;
};

export function buildReceipt(
  result: SheetResult,
  card: NightCardItem[],
  verdicts: BagVerdict[] = [],
  summary: BagSummary | null = null,
): DecisionReceipt {
  return {
    rule: "The discharge sheet owns every dose. Code compares the bag to that sheet. No dose is invented.",
    sheetStatus: result.status,
    quotedLines: card.map((item) => ({
      heading: item.heading,
      body: item.body,
      lineNumber: item.citation?.lineNumber ?? null,
    })),
    bag: verdicts.map((item) => ({
      kind: item.kind,
      detail: item.detail,
      lineNumber: item.sheetLine?.lineNumber ?? null,
    })),
    summary,
    inventedDose: false,
  };
}
