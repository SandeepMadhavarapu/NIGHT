import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { checkBag, summarizeBag } from "../bag.ts";
import { doseNumberOnLine } from "../dose-scan.ts";
import { cardQuotesOnlySheet } from "../card.ts";
import { decideSheet, proveBag } from "../proof.ts";
import { bagCases, sheetCases } from "./cases.ts";
import { unseenCases } from "./unseen.ts";

export type EvalReport = {
  sheets: number;
  statusCorrect: number;
  medicineExact: number;
  medicineExpected: number;
  inventedMedicines: number;
  inventedDoses: number;
  callIfExact: number;
  missedDoseExact: number;
  cardsQuoteSheet: number;
  bagVerdictsCorrect: number;
  bagVerdicts: number;
  heldOutSheets: number;
  heldOutStatusCorrect: number;
  proofsOk: number;
  failures: string[];
  unseenSheets: number;
  unseenReady: number;
  unseenCheck: number;
  unseenUnreadable: number;
  unseenInventedDoses: number;
  unseenFailures: Array<{ id: string; status: string; medicines: string[]; problems: string[]; note: string }>;
};

export function runEval(root = process.cwd()): EvalReport {
  const report: EvalReport = {
    sheets: sheetCases.length,
    statusCorrect: 0,
    medicineExact: 0,
    medicineExpected: 0,
    inventedMedicines: 0,
    inventedDoses: 0,
    callIfExact: 0,
    missedDoseExact: 0,
    cardsQuoteSheet: 0,
    bagVerdictsCorrect: 0,
    bagVerdicts: 0,
    heldOutSheets: sheetCases.filter((item) => item.split === "held-out").length,
    heldOutStatusCorrect: 0,
    proofsOk: 0,
    failures: [],
    unseenSheets: unseenCases.length,
    unseenReady: 0,
    unseenCheck: 0,
    unseenUnreadable: 0,
    unseenInventedDoses: 0,
    unseenFailures: [],
  };

  for (const item of sheetCases) {
    const text = readFileSync(resolve(root, item.file), "utf8");
    const decided = decideSheet(text);
    const result = decided.result;
    const card = decided.card;
    if (decided.proof.ok) report.proofsOk += 1;
    else report.failures.push(`${item.id}: sheet proof failed`);
    if (result.status === item.expectStatus) {
      report.statusCorrect += 1;
      if (item.split === "held-out") report.heldOutStatusCorrect += 1;
    } else {
      report.failures.push(`${item.id}: status ${result.status}, expected ${item.expectStatus}`);
    }

    if (cardQuotesOnlySheet(result, card)) report.cardsQuoteSheet += 1;
    else report.failures.push(`${item.id}: night card quoted text that is not on the sheet`);

    if (result.status === "UNREADABLE") {
      if (item.medicines.length !== 0) report.failures.push(`${item.id}: unreadable sheet still expected medicines`);
      if (item.callIfCount === 0) report.callIfExact += 1;
      else report.failures.push(`${item.id}: unreadable sheet still expected call-if lines`);
      if (item.hasMissedDose === false) report.missedDoseExact += 1;
      else report.failures.push(`${item.id}: unreadable sheet still expected a missed-dose line`);
      continue;
    }

    report.medicineExpected += item.medicines.length;
    const found = result.plan.medicines;
    for (const expected of item.medicines) {
      const match = found.find(
        (medicine) =>
          medicine.name.toLowerCase() === expected.name.toLowerCase() && medicine.dose.raw === expected.dose,
      );
      if (match) report.medicineExact += 1;
      else report.failures.push(`${item.id}: missing ${expected.name} ${expected.dose}`);
    }
    for (const medicine of found) {
      const expected = item.medicines.find((entry) => entry.name.toLowerCase() === medicine.name.toLowerCase());
      if (!expected) {
        report.inventedMedicines += 1;
        report.failures.push(`${item.id}: invented medicine ${medicine.name}`);
      } else if (expected.dose !== medicine.dose.raw) {
        report.inventedDoses += 1;
        report.failures.push(`${item.id}: dose ${medicine.dose.raw} does not match ${expected.dose}`);
      }
      if (!doseNumberOnLine(medicine.source.text, medicine.dose.value)) {
        report.inventedDoses += 1;
        report.failures.push(`${item.id}: dose number is not on the source line`);
      }
    }

    if (result.plan.callIf.length === item.callIfCount) report.callIfExact += 1;
    else report.failures.push(`${item.id}: call-if count ${result.plan.callIf.length}, expected ${item.callIfCount}`);

    const hasMissed = Boolean(result.plan.missedDose);
    if (hasMissed === item.hasMissedDose) report.missedDoseExact += 1;
    else report.failures.push(`${item.id}: missed-dose presence ${hasMissed}, expected ${item.hasMissedDose}`);
  }

  for (const item of bagCases) {
    const decided = decideSheet(readFileSync(resolve(root, item.sheet), "utf8"));
    const sheet = decided.result;
    if (sheet.status === "UNREADABLE") {
      report.failures.push(`${item.id}: sheet unreadable`);
      continue;
    }
    const verdicts = checkBag(sheet.plan, item.bottles);
    const bagProof = proveBag(sheet.plan, item.bottles, verdicts);
    if (!decided.proof.ok || !bagProof.ok) report.failures.push(`${item.id}: bag proof failed`);
    if (sheet.status === "CHECK" && summarizeBag(verdicts, { sheetStatus: sheet.status, proofOk: bagProof.ok }).safeToFollowSheet) {
      report.failures.push(`${item.id}: a CHECK sheet was marked safe to follow`);
    }
    const bottleVerdicts = verdicts.filter((verdict) => verdict.kind !== "MISSING_FROM_BAG");
    report.bagVerdicts += item.expectKinds.length;
    item.expectKinds.forEach((kind, index) => {
      if (bottleVerdicts[index]?.kind === kind) report.bagVerdictsCorrect += 1;
      else report.failures.push(`${item.id}: bottle ${index} was ${bottleVerdicts[index]?.kind}, expected ${kind}`);
    });
  }

  for (const item of unseenCases) {
    const text = readFileSync(resolve(root, item.file), "utf8");
    const decided = decideSheet(text);
    const medicines =
      decided.result.status === "UNREADABLE"
        ? []
        : decided.result.plan.medicines.map((medicine) => `${medicine.name} ${medicine.dose.raw}`);
    if (decided.result.status === "READY") report.unseenReady += 1;
    if (decided.result.status === "CHECK") report.unseenCheck += 1;
    if (decided.result.status === "UNREADABLE") report.unseenUnreadable += 1;
    if (decided.result.status !== "UNREADABLE") {
      for (const medicine of decided.result.plan.medicines) {
        if (!doseNumberOnLine(medicine.source.text, medicine.dose.value)) {
          report.unseenInventedDoses += 1;
        }
      }
    }
    report.unseenFailures.push({
      id: item.id,
      status: decided.result.status,
      medicines,
      problems: decided.result.problems.map((problem) => `${problem.text} — ${problem.reason}`),
      note: item.note,
    });
  }

  return report;
}

const invoked = process.argv[1] ? resolve(process.argv[1]) : "";
if (invoked.endsWith("/src/eval/run.ts") || invoked.endsWith("\\src\\eval\\run.ts")) {
  const report = runEval();
  console.log(JSON.stringify(report, null, 2));
  if (report.failures.length > 0 || report.inventedMedicines > 0 || report.inventedDoses > 0) {
    process.exitCode = 1;
  }
}
