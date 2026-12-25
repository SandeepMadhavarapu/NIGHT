import { doseNumberOnLine } from "./dose-scan.ts";
import { decideSheet } from "./proof.ts";
import type { DecisionProof } from "./proof.ts";
import type { NightCardItem, SheetResult } from "./types.ts";

export type Transcription = {
  text: string;
  source: "typed" | "ocr" | "pdf" | "speech";
  modelWroteDose: false;
};

export function lockTranscription(text: string, source: Transcription["source"]): {
  transcription: Transcription;
  result: SheetResult;
  card: NightCardItem[];
  proof: DecisionProof;
} {
  const transcription: Transcription = {
    text,
    source,
    modelWroteDose: false,
  };
  const decided = decideSheet(transcription.text);
  const invented =
    decided.result.status !== "UNREADABLE" &&
    decided.result.plan.medicines.some((medicine) => !doseNumberOnLine(transcription.text, medicine.dose.value));
  if (invented) {
    return {
      transcription,
      result: {
        status: "UNREADABLE",
        reason: "A dose number was not in the transcribed sheet. No dose was kept.",
        problems: [],
      },
      card: [
        {
          kind: "refuse",
          heading: "Card not built",
          body: "A dose number was not in the transcribed sheet. No dose was kept.",
          citation: null,
          timing: null,
          doseLabel: null,
        },
      ],
      proof: { ...decided.proof, ok: false, inventedDose: true },
    };
  }
  return { transcription, ...decided };
}
