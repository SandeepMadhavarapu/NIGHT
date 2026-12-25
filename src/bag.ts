import { canonicalName } from "./aliases.ts";
import { parseBottle } from "./bottle.ts";
import { drugsMatch } from "./rxnorm.ts";
import { isExpired, parseExpiry, parseFlexibleDate } from "./dates.ts";
import { formClass, quotedForm, schedulesConflict } from "./form.ts";
import { dosesEqual } from "./normalize.ts";
import { foodsConflict, routesConflict } from "./route.ts";
import { allergyLineFor, medicineOnSheet, stoppedLineFor } from "./sheet.ts";
import type { BagSummary, BagVerdict, Concentration, Plan } from "./types.ts";

export async function checkBagResolved(plan: Plan, bottleTexts: string[]): Promise<BagVerdict[]> {
  const resolved = new Map<string, string>();
  for (const bottleText of bottleTexts) {
    const parsed = parseBottle(bottleText);
    if ("unreadable" in parsed) continue;
    if (medicineOnSheet(plan, parsed.name) || allergyLineFor(plan, parsed.name) || stoppedLineFor(plan, parsed.name)) {
      continue;
    }
    for (const medicine of plan.medicines) {
      if (await drugsMatch(parsed.name, medicine.name)) {
        resolved.set(parsed.name, medicine.name);
        break;
      }
    }
  }
  return checkBag(plan, bottleTexts, resolved);
}

export function checkBag(plan: Plan, bottleTexts: string[], resolved: Map<string, string> = new Map()): BagVerdict[] {
  const verdicts: BagVerdict[] = [];
  const seen = new Set<string>();
  const found = new Set<string>();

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

    const bottleName = resolveBottleName(plan, resolved.get(parsed.name) ?? parsed.name);
    const allergy = allergyLineFor(plan, bottleName);
    if (allergy) {
      verdicts.push({
        kind: "ALLERGY_CONFLICT",
        bottleText,
        medicineName: bottleName,
        sheetLine: allergy,
        detail: `${bottleName} matches an allergy line on the sheet. Do not treat this bottle as a planned medicine.`,
      });
      continue;
    }

    const stopped = stoppedLineFor(plan, bottleName);
    if (stopped) {
      verdicts.push({
        kind: "STOPPED",
        bottleText,
        medicineName: bottleName,
        sheetLine: stopped,
        detail: `${bottleName} is listed under stop on the discharge sheet.`,
      });
      continue;
    }

    const medicine = medicineOnSheet(plan, bottleName);
    const sheetDate = plan.sheetDate ? parseFlexibleDate(plan.sheetDate.text.replace(/^date\s*:\s*/i, "")) : null;
    const expiry = parseExpiry(bottleText);
    if (expiry && plan.sheetDate && !sheetDate) {
      verdicts.push({
        kind: "UNREADABLE",
        bottleText,
        medicineName: medicine?.name ?? bottleName,
        sheetLine: medicine?.source ?? plan.sheetDate,
        detail: "The sheet date could not be read, so the bottle expiry was not checked. No dose was chosen.",
      });
      if (medicine) found.add(canonicalName(medicine.name));
      continue;
    }
    if (sheetDate && expiry && isExpired(expiry, sheetDate)) {
      verdicts.push({
        kind: "EXPIRED",
        bottleText,
        medicineName: medicine?.name ?? bottleName,
        sheetLine: medicine?.source ?? null,
        detail: `The bottle expiry is before the sheet date. The sheet line is shown. No replacement dose was chosen.`,
      });
      if (medicine) {
        seen.add(canonicalName(medicine.name));
        found.add(canonicalName(medicine.name));
      }
      continue;
    }

    if (!medicine) {
      verdicts.push({
        kind: "NOT_ON_SHEET",
        bottleText,
        medicineName: bottleName,
        sheetLine: null,
        detail: `${bottleName} is not named on the discharge sheet.`,
      });
      continue;
    }

    const key = canonicalName(medicine.name);
    const alreadyMatched = seen.has(key);
    found.add(key);

    if (parsed.ambiguousDose || !parsed.dose) {
      verdicts.push({
        kind: "DOSE_UNREADABLE",
        bottleText,
        medicineName: medicine.name,
        sheetLine: medicine.source,
        detail: parsed.ambiguousDose
          ? `The bottle names ${medicine.name}, but more than one dose was read. The sheet line is shown. No dose was chosen.`
          : `The bottle names ${medicine.name}, but the dose could not be read. The sheet line is shown. No dose was guessed.`,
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

    if (!sameConcentration(medicine.concentration, parsed.concentration)) {
      verdicts.push({
        kind: "CONCENTRATION_MISMATCH",
        bottleText,
        medicineName: medicine.name,
        sheetLine: medicine.source,
        detail: concentrationDetail(medicine.dose.raw, medicine.concentration, parsed.concentration),
      });
      continue;
    }

    const sheetForm = formClass(medicine.source.text);
    const bottleForm = formClass(bottleText);
    const sheetQuoted = normalizeForm(quotedForm(medicine.source.text));
    const bottleQuoted = normalizeForm(quotedForm(bottleText));
    if (
      (sheetForm && bottleForm && sheetForm !== bottleForm) ||
      (sheetQuoted && bottleQuoted && sheetQuoted !== bottleQuoted)
    ) {
      verdicts.push({
        kind: "FORM_MISMATCH",
        bottleText,
        medicineName: medicine.name,
        sheetLine: medicine.source,
        detail: `The bottle form does not match the sheet. The sheet line is shown. No dose was chosen from the bottle.`,
      });
      continue;
    }

    if (routesConflict(medicine.source.text, bottleText)) {
      verdicts.push({
        kind: "ROUTE_MISMATCH",
        bottleText,
        medicineName: medicine.name,
        sheetLine: medicine.source,
        detail: `The bottle route does not match the sheet. The sheet line is shown. No route was chosen from the bottle.`,
      });
      continue;
    }

    if (foodsConflict(medicine.source.text, bottleText)) {
      verdicts.push({
        kind: "FOOD_CONFLICT",
        bottleText,
        medicineName: medicine.name,
        sheetLine: medicine.source,
        detail: `The bottle food instruction does not match the sheet. The sheet line is shown. No food instruction was chosen from the bottle.`,
      });
      continue;
    }

    if (schedulesConflict(medicine.source.text, bottleText)) {
      verdicts.push({
        kind: "SCHEDULE_CONFLICT",
        bottleText,
        medicineName: medicine.name,
        sheetLine: medicine.source,
        detail: `The bottle schedule does not match the sheet. The sheet line is shown. No schedule was chosen from the bottle.`,
      });
      continue;
    }

    if (alreadyMatched) {
      verdicts.push({
        kind: "DUPLICATE",
        bottleText,
        medicineName: medicine.name,
        sheetLine: medicine.source,
        detail: `${medicine.name} already appeared in this bag check. The sheet line is shown again. No extra dose was added.`,
      });
      continue;
    }
    seen.add(key);

    verdicts.push({
      kind: "MATCH",
      bottleText,
      medicineName: medicine.name,
      sheetLine: medicine.source,
      detail: `The bottle dose ${parsed.dose.raw} matches the sheet.`,
    });
  }

  for (const medicine of plan.medicines) {
    if (!found.has(canonicalName(medicine.name))) {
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

export function summarizeBag(
  verdicts: BagVerdict[],
  options: { sheetStatus?: "READY" | "CHECK" | "UNREADABLE"; proofOk?: boolean } = {},
): BagSummary {
  const count = (kind: BagVerdict["kind"]) => verdicts.filter((item) => item.kind === kind).length;
  const summary: BagSummary = {
    match: count("MATCH"),
    differentDose: count("DIFFERENT_DOSE"),
    notOnSheet: count("NOT_ON_SHEET"),
    missing: count("MISSING_FROM_BAG"),
    stopped: count("STOPPED"),
    allergy: count("ALLERGY_CONFLICT"),
    duplicate: count("DUPLICATE"),
    unreadable: count("UNREADABLE"),
    doseUnreadable: count("DOSE_UNREADABLE"),
    expired: count("EXPIRED"),
    labelConflict: count("LABEL_CONFLICT"),
    formMismatch: count("FORM_MISMATCH"),
    scheduleConflict: count("SCHEDULE_CONFLICT"),
    concentrationMismatch: count("CONCENTRATION_MISMATCH"),
    routeMismatch: count("ROUTE_MISMATCH"),
    foodConflict: count("FOOD_CONFLICT"),
    safeToFollowSheet: false,
  };
  summary.safeToFollowSheet =
    options.sheetStatus !== "CHECK" &&
    options.sheetStatus !== "UNREADABLE" &&
    options.proofOk !== false &&
    summary.differentDose === 0 &&
    summary.notOnSheet === 0 &&
    summary.missing === 0 &&
    summary.stopped === 0 &&
    summary.allergy === 0 &&
    summary.duplicate === 0 &&
    summary.unreadable === 0 &&
    summary.doseUnreadable === 0 &&
    summary.expired === 0 &&
    summary.labelConflict === 0 &&
    summary.formMismatch === 0 &&
    summary.scheduleConflict === 0 &&
    summary.concentrationMismatch === 0 &&
    summary.routeMismatch === 0 &&
    summary.foodConflict === 0 &&
    summary.match > 0;
  return summary;
}

function resolveBottleName(plan: Plan, parsedName: string): string {
  if (medicineOnSheet(plan, parsedName) || allergyLineFor(plan, parsedName) || stoppedLineFor(plan, parsedName)) {
    return parsedName;
  }
  const words = parsedName.split(/\s+/).filter(Boolean);
  for (let index = 1; index < words.length; index += 1) {
    const candidate = words.slice(index).join(" ");
    if (medicineOnSheet(plan, candidate) || allergyLineFor(plan, candidate) || stoppedLineFor(plan, candidate)) {
      return candidate;
    }
  }
  return parsedName;
}

function normalizeForm(form: string | null): string | null {
  if (!form) return null;
  return form.toLowerCase().replace(/s$/, "");
}

function sameConcentration(sheet: Concentration | null, bottle: Concentration | null): boolean {
  if (!sheet && !bottle) return true;
  if (!sheet || !bottle) return false;
  return sheet.perValue === bottle.perValue && sheet.perUnit === bottle.perUnit;
}

function concentrationDetail(
  dose: string,
  sheet: Concentration | null,
  bottle: Concentration | null,
): string {
  const sheetText = sheet ? `${dose}/${sheet.raw}` : dose;
  const bottleText = bottle ? `${dose}/${bottle.raw}` : dose;
  return `The bottle reads ${bottleText}. The sheet says ${sheetText}. No dose was chosen from the bottle.`;
}
