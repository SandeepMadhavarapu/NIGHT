import { parseBottle } from "./bottle.ts";
import { dosesEqual, normalizeName } from "./normalize.ts";
import { medicineOnSheet } from "./sheet.ts";
import type { BagVerdict, Plan } from "./types.ts";

export function checkBag(plan: Plan, bottleTexts: string[]): BagVerdict[] {
  const verdicts: BagVerdict[] = [];
  const seen = new Set<string>();

  for (const bottleText of bottleTexts) {
    const parsed = parseBottle(bottleText);
    if ("unreadable" in parsed) {
      verdicts.push({
        kind: "UNREADABLE",
        bottleText,
        medicineName: null,
        sheetLine: null,
        detail: parsed.reason,
      });
      continue;
    }

    const medicine = medicineOnSheet(plan, parsed.name);
    if (!medicine) {
      verdicts.push({
        kind: "NOT_ON_SHEET",
        bottleText,
        medicineName: parsed.name,
        sheetLine: null,
        detail: `${parsed.name} is not named on the discharge sheet.`,
      });
      continue;
    }

    seen.add(normalizeName(medicine.name));

    if (!parsed.dose) {
      verdicts.push({
        kind: "DOSE_UNREADABLE",
        bottleText,
        medicineName: medicine.name,
        sheetLine: medicine.source,
        detail: `The bottle names ${medicine.name}, but the dose could not be read. The sheet line is shown. No dose was guessed.`,
      });
      continue;
    }

    if (!dosesEqual(parsed.dose, medicine.dose)) {
      verdicts.push({
        kind: "DIFFERENT_DOSE",
        bottleText,
        medicineName: medicine.name,
        sheetLine: medicine.source,
        detail: `The bottle reads ${parsed.dose.raw}. The sheet says ${medicine.dose.raw}.`,
      });
      continue;
    }

    verdicts.push({
      kind: "MATCH",
      bottleText,
      medicineName: medicine.name,
      sheetLine: medicine.source,
      detail: `The bottle dose ${parsed.dose.raw} matches the sheet.`,
    });
  }

  for (const medicine of plan.medicines) {
    if (!seen.has(normalizeName(medicine.name))) {
      verdicts.push({
        kind: "MISSING_FROM_BAG",
        bottleText: "",
        medicineName: medicine.name,
        sheetLine: medicine.source,
        detail: `${medicine.name} is on the sheet and was not found in the bag.`,
      });
    }
  }

  return verdicts;
}
