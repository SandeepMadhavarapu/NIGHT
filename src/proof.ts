import { createHash } from "node:crypto";
import { parseBottle } from "./bottle.ts";
import { buildNightCard, cardQuotesOnlySheet } from "./card.ts";
import { doseNumberOnLine, hasDoseRange, hasWeightDose, findDoseHits } from "./dose-scan.ts";
import { dosesEqual } from "./normalize.ts";
import { foodsConflict, routesConflict } from "./route.ts";
import { formClass, quotedForm, schedulesConflict } from "./form.ts";
import { allergyLineFor, parseSheet, stoppedLineFor } from "./sheet.ts";
import type { BagVerdict, NightCardItem, Plan, SheetResult } from "./types.ts";

export type ProofCheck = {
  id: string;
  ok: boolean;
  detail: string;
};

export type DecisionProof = {
  ok: boolean;
  inventedDose: boolean;
  sheetFingerprint: string;
  checks: ProofCheck[];
};

export function sheetFingerprint(text: string): string {
  return createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex");
}

export function proveSheet(text: string, result: SheetResult, card: NightCardItem[]): DecisionProof {
  const checks: ProofCheck[] = [];
  const fingerprint = sheetFingerprint(text);
  checks.push({
    id: "card-quotes-sheet",
    ok: cardQuotesOnlySheet(result, card),
    detail: "Every quoted card line comes from the sheet.",
  });

  if (result.status === "UNREADABLE") {
    checks.push({
      id: "unreadable-keeps-no-dose",
      ok: card.every((item) => item.doseLabel === null),
      detail: "An unreadable page keeps no dose.",
    });
    return finish(fingerprint, checks);
  }

  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  for (const medicine of result.plan.medicines) {
    const source = collapse(lines[medicine.source.lineNumber - 1] ?? "");
    const cited = collapse(medicine.source.text);
    checks.push({
      id: `source-line-${medicine.source.lineNumber}`,
      ok: source === cited && cited.length > 0,
      detail: `${medicine.name} cites the sheet line it was read from.`,
    });
    checks.push({
      id: `name-on-line-${medicine.source.lineNumber}`,
      ok: cited.toLowerCase().includes(medicine.name.toLowerCase()),
      detail: `${medicine.name} appears on its cited line.`,
    });
    checks.push({
      id: `dose-on-line-${medicine.source.lineNumber}`,
      ok:
        doseNumberOnLine(cited, medicine.dose.value) &&
        findDoseHits(cited).some(hit => dosesEqual(hit.dose, medicine.dose) &&
          hit.concentration?.perValue === medicine.concentration?.perValue) &&
        !hasDoseRange(cited) &&
        !hasWeightDose(cited),
      detail: `${medicine.name} strength and unit occur together on the cited line.`,
    });
    if (medicine.concentration) {
      const compactLine = cited.replace(/\s+/g, "").toLowerCase();
      const compactDose = `${medicine.dose.value}${medicine.dose.unit}/${medicine.concentration.perValue}ml`;
      const compactConcentration = `${medicine.concentration.perValue}ml`;
      checks.push({
        id: `concentration-on-line-${medicine.source.lineNumber}`,
        ok: compactLine.includes(compactDose) || compactLine.includes(compactConcentration),
        detail: `${medicine.name} concentration appears on its cited line.`,
      });
    }
    checks.push({
      id: `not-stopped-${medicine.source.lineNumber}`,
      ok: !stoppedLineFor(result.plan, medicine.name),
      detail: `${medicine.name} is not also listed under stop or hold.`,
    });
    checks.push({
      id: `not-allergy-${medicine.source.lineNumber}`,
      ok: !allergyLineFor(result.plan, medicine.name),
      detail: `${medicine.name} does not match an allergy line.`,
    });
  }

  return finish(fingerprint, checks);
}

export function proveBag(plan: Plan, bottles: string[], verdicts: BagVerdict[]): DecisionProof {
  const checks: ProofCheck[] = [];
  const bottleVerdicts = verdicts.filter((item) => item.kind !== "MISSING_FROM_BAG" && item.kind !== "LABEL_CONFLICT");
  checks.push({
    id: "one-verdict-per-bottle",
    ok: bottleVerdicts.length === bottles.length,
    detail: "Each bottle claim has one verdict.",
  });

  bottles.forEach((bottleText, index) => {
    const verdict = bottleVerdicts[index];
    if (!verdict) {
      checks.push({ id: `bottle-${index}`, ok: false, detail: "A bottle claim has no verdict." });
      return;
    }
    if (verdict.kind !== "MATCH") {
      checks.push({
        id: `bottle-${index}-not-invented`,
        ok: true,
        detail: "A non-match verdict does not add a dose.",
      });
      return;
    }
    const parsed = parseBottle(bottleText);
    const medicine = plan.medicines.find((item) => item.source.text === verdict.sheetLine?.text);
    const doseOk =
      !("unreadable" in parsed) &&
      Boolean(medicine && parsed.dose && dosesEqual(parsed.dose, medicine.dose));
    const concentrationOk =
      !("unreadable" in parsed) &&
      Boolean(medicine) &&
      sameConcentration(medicine?.concentration ?? null, parsed.concentration);
    const formOk = medicine ? formsAgree(medicine.source.text, bottleText) : false;
    const routeOk = medicine ? !routesConflict(medicine.source.text, bottleText) : false;
    const foodOk = medicine ? !foodsConflict(medicine.source.text, bottleText) : false;
    const scheduleOk = medicine ? !schedulesConflict(medicine.source.text, bottleText) : false;
    checks.push({
      id: `match-${index}`,
      ok: doseOk && concentrationOk && formOk && routeOk && foodOk && scheduleOk,
      detail: "A MATCH keeps the sheet dose and agrees on concentration, form, route, food, and schedule.",
    });
  });

  return finish(sheetFingerprint(bottles.join("\n")), checks);
}

export function decideSheet(text: string): {
  result: SheetResult;
  card: NightCardItem[];
  proof: DecisionProof;
} {
  const parsed = parseSheet(text);
  const card = buildNightCard(parsed);
  const proof = proveSheet(text, parsed, card);
  if (proof.ok) return { result: parsed, card, proof };
  const refused: SheetResult = {
    status: "UNREADABLE",
    reason: "The card could not be proved against the sheet. No dose was kept.",
    problems: parsed.problems,
  };
  return { result: refused, card: buildNightCard(refused), proof };
}

function finish(fingerprint: string, checks: ProofCheck[]): DecisionProof {
  return {
    ok: checks.every((item) => item.ok),
    inventedDose: checks.some((item) => item.id.startsWith("dose-on-line-") && !item.ok),
    sheetFingerprint: fingerprint,
    checks,
  };
}

function collapse(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function sameConcentration(
  sheet: { perValue: number; perUnit: string } | null,
  bottle: { perValue: number; perUnit: string } | null,
): boolean {
  if (!sheet && !bottle) return true;
  if (!sheet || !bottle) return false;
  return sheet.perValue === bottle.perValue && sheet.perUnit === bottle.perUnit;
}

function formsAgree(sheetLine: string, bottleLine: string): boolean {
  const sheetClass = formClass(sheetLine);
  const bottleClass = formClass(bottleLine);
  if (sheetClass && bottleClass && sheetClass !== bottleClass) return false;
  const sheetForm = normalizeForm(quotedForm(sheetLine));
  const bottleForm = normalizeForm(quotedForm(bottleLine));
  if (sheetForm && bottleForm && sheetForm !== bottleForm) return false;
  return true;
}

function normalizeForm(form: string | null): string | null {
  if (!form) return null;
  return form.toLowerCase().replace(/s$/, "");
}
