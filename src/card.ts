import { doseNumberOnLine } from "./dose-scan.ts";
import type { NightCardItem, Plan, SheetResult } from "./types.ts";

export function buildNightCard(result: SheetResult): NightCardItem[] {
  if (result.status === "UNREADABLE") {
    return [
      {
        kind: "refuse",
        heading: "Card not built",
        body: result.reason,
        citation: null,
        timing: null,
        doseLabel: null,
      },
      ...result.problems.map((problem) => ({
        kind: "check" as const,
        heading: "Check this line",
        body: `${problem.text} — ${problem.reason}`,
        citation: { text: problem.text, lineNumber: problem.lineNumber },
        timing: null,
        doseLabel: null,
      })),
    ];
  }

  const plan = result.plan;
  const items: NightCardItem[] = [];

  if (plan.allergies.length === 0) {
    items.push({
      kind: "silent",
      heading: "Allergies",
      body: "The sheet does not list allergies.",
      citation: null,
      timing: null,
      doseLabel: null,
    });
  } else {
    for (const allergy of plan.allergies) {
      items.push({
        kind: "allergy",
        heading: "Allergy",
        body: allergy.text,
        citation: allergy,
        timing: null,
        doseLabel: null,
      });
    }
  }

  for (const stopped of plan.stopped) {
    items.push({
      kind: "stop",
      heading: "Stop",
      body: stopped.text,
      citation: stopped,
      timing: null,
      doseLabel: null,
    });
  }

  for (const medicine of plan.medicines) {
    items.push({
      kind: "medicine",
      heading: medicine.name,
      body: medicine.source.text,
      citation: medicine.source,
      timing: medicine.timing,
      doseLabel: doseNumberOnLine(medicine.source.text, medicine.dose.value)
        ? medicine.concentration
          ? `${medicine.dose.raw}/${medicine.concentration.raw}`
          : medicine.dose.raw
        : null,
    });
  }

  if (plan.callIf.length === 0) {
    items.push({
      kind: "silent",
      heading: "Call if",
      body: "The sheet does not list warning signs.",
      citation: null,
      timing: null,
      doseLabel: null,
    });
  } else {
    for (const warning of plan.callIf) {
      items.push({
        kind: "call",
        heading: "Call if",
        body: warning.text,
        citation: warning,
        timing: null,
        doseLabel: null,
      });
    }
  }

  items.push({
    kind: plan.followUp ? "follow" : "silent",
    heading: "Follow-up",
    body: plan.followUp ? plan.followUp.text : "The sheet does not name a follow-up visit.",
    citation: plan.followUp,
    timing: null,
    doseLabel: null,
  });

  items.push({
    kind: plan.missedDose ? "missed" : "silent",
    heading: "Missed dose",
    body: plan.missedDose
      ? plan.missedDose.text
      : "The sheet does not say what to do if a dose is missed.",
    citation: plan.missedDose,
    timing: null,
    doseLabel: null,
  });

  if (plan.phone) {
    items.push({
      kind: "phone",
      heading: "Questions",
      body: plan.phone.text,
      citation: plan.phone,
      timing: null,
      doseLabel: null,
    });
  }

  if (result.status === "CHECK") {
    for (const problem of result.problems) {
      items.push({
        kind: "check",
        heading: "Check this line",
        body: `${problem.text} — ${problem.reason}`,
        citation: { text: problem.text, lineNumber: problem.lineNumber },
        timing: null,
        doseLabel: null,
      });
    }
  }

  return items;
}

export function cardQuotesOnlySheet(result: SheetResult, card: NightCardItem[]): boolean {
  if (result.status === "UNREADABLE") {
    return card.every((item) => {
      if (item.citation === null) return item.kind === "refuse";
      return item.heading === "Check this line" && result.problems.some((problem) => problem.text === item.citation?.text);
    });
  }
  const sheetText = collectSheetText(result.plan);
  return card.every((item) => {
    if (item.timing && item.citation && !item.citation.text.toLowerCase().includes(item.timing.toLowerCase())) {
      return false;
    }
    if (item.doseLabel && item.citation && !doseNumberOnLine(item.citation.text, Number(item.doseLabel.match(/\d+(?:\.\d+)?/)?.[0]))) {
      return false;
    }
    if (
      item.doseLabel?.includes("/") &&
      item.citation &&
      !item.citation.text.replace(/\s+/g, "").toLowerCase().includes(item.doseLabel.replace(/\s+/g, "").toLowerCase()) &&
      !/\/\s*\d+(?:\.\d+)?\s*ml\b/i.test(item.citation.text)
    ) {
      return false;
    }
    if (!item.citation) {
      return (
        item.body === "The sheet does not list warning signs." ||
        item.body === "The sheet does not name a follow-up visit." ||
        item.body === "The sheet does not say what to do if a dose is missed." ||
        item.body === "The sheet does not list allergies."
      );
    }
    return sheetText.has(item.citation.text) || item.heading === "Check this line";
  });
}

function collectSheetText(plan: Plan): Set<string> {
  const texts = new Set<string>();
  for (const medicine of plan.medicines) texts.add(medicine.source.text);
  for (const line of plan.stopped) texts.add(line.text);
  for (const line of plan.allergies) texts.add(line.text);
  for (const line of plan.callIf) texts.add(line.text);
  if (plan.followUp) texts.add(plan.followUp.text);
  if (plan.missedDose) texts.add(plan.missedDose.text);
  if (plan.phone) texts.add(plan.phone.text);
  return texts;
}
