import { lineMentionsName, namesMatch } from "./aliases.ts";
import { parseSheetDate } from "./dates.ts";
import { collapseSpace, normalizeName, parseDose, splitLines } from "./normalize.ts";
import { quotedTiming } from "./timing.ts";
import type { CitedLine, Medicine, Plan, SheetProblem, SheetResult } from "./types.ts";

const MEDICINE_HEADINGS = [
  "medicines",
  "medications",
  "medicine list",
  "medication list",
  "medicines to take",
  "new medicines",
  "discharge medicines",
  "home medicines",
];

const STOP_HEADINGS = ["stop", "stop taking", "stopped medicines", "discontinued", "do not take"];

const ALLERGY_HEADINGS = ["allergies", "allergy", "known allergies", "drug allergies"];

const CALL_HEADINGS = [
  "call the clinic if",
  "call if",
  "call your clinic if",
  "seek care if",
  "get help if",
  "go to the emergency department if",
  "warning signs",
  "return precautions",
];

const FOLLOW_HEADINGS = ["follow-up", "follow up", "followup", "next appointment"];

const MISSED_HEADINGS = ["missed dose", "if you miss a dose", "if a dose is missed"];

const PHONE_HEADINGS = ["questions", "clinic phone", "contact"];

const MEDICINE_LINE =
  /^(?:\d+[\).\:-]\s*)?([A-Za-z][A-Za-z0-9-]{2,}(?:\s+[A-Za-z][A-Za-z0-9-]{1,}){0,3})\s+(\d+(?:\.\d+)?)\s*(mg|mcg|ug|g|ml|milligrams?|micrograms?|grams?|millilit(?:er|re)s?|units?)\b(.*)$/i;

const MEDICINE_HINT =
  /\b(mg|mcg|ml|tablet|capsule|daily|twice|dose|take|mouth)\b/i;

type Section = "none" | "medicines" | "stop" | "allergy" | "call" | "follow" | "missed" | "phone" | "other";

export function parseSheet(text: string): SheetResult {
  const lines = splitLines(text);
  const nonempty = lines.map((line) => collapseSpace(line)).filter(Boolean);
  if (nonempty.length === 0) {
    return { status: "UNREADABLE", reason: "The page has no readable text.", problems: [] };
  }

  const letters = nonempty.join(" ").replace(/[^A-Za-z]/g, "");
  if (letters.length < 24) {
    return {
      status: "UNREADABLE",
      reason: "The page does not contain enough readable words to quote a discharge sheet.",
      problems: [],
    };
  }

  const plan: Plan = {
    medicines: [],
    stopped: [],
    allergies: [],
    callIf: [],
    followUp: null,
    missedDose: null,
    phone: null,
    sheetDate: parseSheetDate(text),
  };
  const problems: SheetProblem[] = [];
  let section: Section = "none";
  let sawMedicineHeading = false;

  lines.forEach((raw, index) => {
    const lineNumber = index + 1;
    const textLine = collapseSpace(raw);
    if (!textLine) return;

    const heading = headingOf(textLine);
    if (heading) {
      section = heading;
      if (heading === "medicines") sawMedicineHeading = true;
      return;
    }

    if (section === "medicines" || (!sawMedicineHeading && section === "none" && looksLikeMedicine(textLine))) {
      const medicine = parseMedicineLine(textLine, lineNumber);
      if (medicine) {
        if (plan.medicines.some((item) => namesMatch(item.name, medicine.name))) {
          problems.push({
            lineNumber,
            text: textLine,
            reason: "This medicine name appears more than once. The later line was left off the card.",
          });
          return;
        }
        plan.medicines.push(medicine);
        return;
      }
      if (section === "medicines" || looksLikeMedicine(textLine)) {
        problems.push({
          lineNumber,
          text: textLine,
          reason: "This line looks like a medicine, but the name, dose, or unit is incomplete. No dose was guessed.",
        });
      }
      return;
    }

    if (section === "stop") {
      plan.stopped.push({ text: stripBullet(textLine), lineNumber });
      return;
    }
    if (section === "allergy") {
      plan.allergies.push({ text: stripBullet(textLine), lineNumber });
      return;
    }
    if (section === "call") {
      plan.callIf.push({ text: stripBullet(textLine), lineNumber });
      return;
    }
    if (section === "follow" && !plan.followUp) {
      plan.followUp = { text: textLine, lineNumber };
      return;
    }
    if (section === "follow" && plan.followUp) {
      plan.followUp = {
        text: `${plan.followUp.text} ${textLine}`,
        lineNumber: plan.followUp.lineNumber,
      };
      return;
    }
    if (section === "missed") {
      plan.missedDose = plan.missedDose
        ? { text: `${plan.missedDose.text} ${textLine}`, lineNumber: plan.missedDose.lineNumber }
        : { text: textLine, lineNumber };
      return;
    }
    if (section === "phone" && !plan.phone) {
      plan.phone = { text: textLine, lineNumber };
    }
  });

  if (plan.medicines.length === 0) {
    return {
      status: "UNREADABLE",
      reason: "No medicine line had both a name and a dose with a unit. The card was not built.",
      problems,
    };
  }

  if (problems.length > 0) {
    return { status: "CHECK", plan, problems };
  }
  return { status: "READY", plan, problems: [] };
}

function headingOf(line: string): Section | null {
  const key = line.toLowerCase().replace(/[:.]+$/, "").trim();
  if (MEDICINE_HEADINGS.includes(key)) return "medicines";
  if (STOP_HEADINGS.includes(key)) return "stop";
  if (ALLERGY_HEADINGS.includes(key)) return "allergy";
  if (CALL_HEADINGS.includes(key)) return "call";
  if (FOLLOW_HEADINGS.includes(key)) return "follow";
  if (MISSED_HEADINGS.includes(key)) return "missed";
  if (PHONE_HEADINGS.includes(key)) return "phone";
  if (/^(patient|date|discharge|hospital)\b/i.test(key)) return "other";
  return null;
}

function looksLikeMedicine(line: string): boolean {
  return MEDICINE_HINT.test(line) && /[A-Za-z]{3,}/.test(line);
}

function parseMedicineLine(line: string, lineNumber: number): Medicine | null {
  const match = line.match(MEDICINE_LINE);
  if (!match) return null;
  const name = collapseSpace(match[1]);
  if (isBannedName(name)) return null;
  const dose = parseDose(Number(match[2]), match[3]);
  if (!dose) return null;
  return {
    name,
    dose,
    directions: collapseSpace(match[4] ?? ""),
    timing: quotedTiming(line),
    source: { text: line, lineNumber },
  };
}

function isBannedName(name: string): boolean {
  const key = normalizeName(name);
  return ["patient", "date", "clinic", "phone", "follow", "call", "stop", "take"].includes(key);
}

function stripBullet(line: string): string {
  return line.replace(/^[-*•]\s*/, "");
}

export function medicineOnSheet(plan: Plan, name: string): Medicine | undefined {
  return plan.medicines.find((item) => namesMatch(item.name, name));
}

export function citedMedicines(plan: Plan): CitedLine[] {
  return plan.medicines.map((item) => item.source);
}

export function stoppedLineFor(plan: Plan, name: string): CitedLine | undefined {
  const key = normalizeName(name);
  if (!key || key === "none" || key.startsWith("none ")) return undefined;
  return plan.stopped.find((line) => {
    const lineKey = normalizeName(line.text);
    if (!lineKey || /^(none|not listed|n a|nil)\b/.test(lineKey)) return false;
    return lineMentionsName(line.text, name);
  });
}

export function allergyLineFor(plan: Plan, name: string): CitedLine | undefined {
  const key = normalizeName(name);
  if (!key) return undefined;
  return plan.allergies.find((line) => {
    const lineKey = normalizeName(line.text);
    if (!lineKey || /^(nkda|nka|none|no known|no allergies)\b/.test(lineKey)) return false;
    return lineMentionsName(line.text, name) || lineKey.includes(key) || key.includes(lineKey);
  });
}
