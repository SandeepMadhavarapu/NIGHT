import { canonicalName, namesMatch } from "./aliases.ts";
import type { BagVerdict, Plan } from "./types.ts";

export type ReconcileRow = {
  medicineName: string;
  sheetDose: string;
  sheetLine: number;
  sheetText: string;
  bagText: string | null;
  kind: BagVerdict["kind"] | "WAITING";
  detail: string;
};

export function buildReconcileBoard(plan: Plan, verdicts: BagVerdict[]): ReconcileRow[] {
  const rows: ReconcileRow[] = [];

  for (const medicine of plan.medicines) {
    const match = verdicts.find(
      (item) => item.medicineName && canonicalName(item.medicineName) === canonicalName(medicine.name),
    );
    rows.push({
      medicineName: medicine.name,
      sheetDose: medicine.dose.raw,
      sheetLine: medicine.source.lineNumber,
      sheetText: medicine.source.text,
      bagText: match?.bottleText || null,
      kind: match?.kind ?? "WAITING",
      detail: match?.detail ?? "This sheet medicine has not been checked against the bag yet.",
    });
  }

  for (const verdict of verdicts) {
    if (verdict.kind === "MISSING_FROM_BAG" || verdict.kind === "MATCH" || verdict.kind === "DIFFERENT_DOSE" || verdict.kind === "DOSE_UNREADABLE" || verdict.kind === "DUPLICATE") {
      continue;
    }
    rows.push({
      medicineName: verdict.medicineName ?? "Unread bottle",
      sheetDose: verdict.sheetLine?.text ?? "Not on the sheet",
      sheetLine: verdict.sheetLine?.lineNumber ?? 0,
      sheetText: verdict.sheetLine?.text ?? "The sheet does not name this bottle.",
      bagText: verdict.bottleText || null,
      kind: verdict.kind,
      detail: verdict.detail,
    });
  }

  return rows;
}

export function conflictBoardRow(
  plan: Plan | null,
  conflict: { medicineName: string | null; bottleText: string; detail: string },
): ReconcileRow {
  const medicine = plan?.medicines.find(
    (item) => conflict.medicineName && namesMatch(item.name, conflict.medicineName),
  );
  return {
    medicineName: medicine?.name ?? conflict.medicineName ?? "Label conflict",
    sheetDose: medicine?.dose.raw ?? "No dose chosen",
    sheetLine: medicine?.source.lineNumber ?? 0,
    sheetText: medicine?.source.text ?? "The barcode and the printed label disagree.",
    bagText: conflict.bottleText,
    kind: "LABEL_CONFLICT",
    detail: conflict.detail,
  };
}
