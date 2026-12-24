import type { NightCardItem, Plan, SheetResult } from "./types.ts";

export function buildNightCard(result: SheetResult): NightCardItem[] {
  if (result.status === "UNREADABLE") {
    return [
      {
        heading: "Card not built",
        body: result.reason,
        citation: null,
      },
    ];
  }

  const plan = result.plan;
  const items: NightCardItem[] = [];

  for (const medicine of plan.medicines) {
    items.push({
      heading: medicine.name,
      body: medicine.source.text,
      citation: medicine.source,
    });
  }

  for (const stopped of plan.stopped) {
    items.push({
      heading: "Stop",
      body: stopped.text,
      citation: stopped,
    });
  }

  if (plan.callIf.length === 0) {
    items.push({
      heading: "Call if",
      body: "The sheet does not list warning signs.",
      citation: null,
    });
  } else {
    for (const warning of plan.callIf) {
      items.push({
        heading: "Call if",
        body: warning.text,
        citation: warning,
      });
    }
  }

  items.push({
    heading: "Follow-up",
    body: plan.followUp ? plan.followUp.text : "The sheet does not name a follow-up visit.",
    citation: plan.followUp,
  });

  items.push({
    heading: "Missed dose",
    body: plan.missedDose
      ? plan.missedDose.text
      : "The sheet does not say what to do if a dose is missed.",
    citation: plan.missedDose,
  });

  if (plan.phone) {
    items.push({
      heading: "Questions",
      body: plan.phone.text,
      citation: plan.phone,
    });
  }

  if (result.status === "CHECK") {
    for (const problem of result.problems) {
      items.push({
        heading: "Check this line",
        body: `${problem.text} — ${problem.reason}`,
        citation: { text: problem.text, lineNumber: problem.lineNumber },
      });
    }
  }

  return items;
}

export function cardQuotesOnlySheet(result: SheetResult, card: NightCardItem[]): boolean {
  if (result.status === "UNREADABLE") return card.every((item) => item.citation === null);
  const sheetText = collectSheetText(result.plan);
  return card.every((item) => {
    if (!item.citation) {
      return (
        item.body === "The sheet does not list warning signs." ||
        item.body === "The sheet does not name a follow-up visit." ||
        item.body === "The sheet does not say what to do if a dose is missed."
      );
    }
    return sheetText.has(item.citation.text) || item.heading === "Check this line";
  });
}

function collectSheetText(plan: Plan): Set<string> {
  const texts = new Set<string>();
  for (const medicine of plan.medicines) texts.add(medicine.source.text);
  for (const line of plan.stopped) texts.add(line.text);
  for (const line of plan.callIf) texts.add(line.text);
  if (plan.followUp) texts.add(plan.followUp.text);
  if (plan.missedDose) texts.add(plan.missedDose.text);
  if (plan.phone) texts.add(plan.phone.text);
  return texts;
}
