import { allergyLineMatches } from "./allergy-family.ts";
import { lineMentionsName, namesMatch } from "./aliases.ts";
import { parseSheetDate } from "./dates.ts";
import {
  UNIT,
  distinctDoseKeys,
  findDoseHits,
  hasAmbiguousNumber,
  hasCountedTablets,
  hasDoseRange,
  hasFractionalDose,
  hasNegativeDose,
  hasPatchWithoutRate,
  hasRateDose,
  hasTaper,
  hasWeightDose,
  scanText,
} from "./dose-scan.ts";
import { quotedForm } from "./form.ts";
import { collapseSpace, normalizeName, splitLines } from "./normalize.ts";
import { quotedTiming } from "./timing.ts";
import type { CitedLine, Medicine, Plan, SheetProblem, SheetResult } from "./types.ts";

const MEDICINE_HEADINGS = [
  "medicines",
  "medications",
  "meds",
  "medicine list",
  "medication list",
  "medicines to take",
  "medications to take",
  "new medicines",
  "new medications",
  "new prescriptions",
  "discharge medicines",
  "discharge medications",
  "home medicines",
  "home medications",
  "home meds",
  "current medicines",
  "current medications",
  "current meds",
  "continue these medicines",
  "continue these medications",
  "prescriptions",
  "rx",
];

const STOP_HEADINGS = [
  "stop",
  "stop taking",
  "stopped medicines",
  "stopped medications",
  "discontinued",
  "discontinue",
  "discontinued medicines",
  "discontinued medications",
  "medicines to stop",
  "medications to stop",
  "do not take",
  "hold",
  "withhold",
  "on hold",
  "held medicines",
  "held medications",
];

const ALLERGY_HEADINGS = [
  "allergies",
  "allergy",
  "known allergies",
  "drug allergies",
  "known drug allergies",
  "patient allergies",
  "adverse reactions",
  "adverse drug reactions",
];

const CALL_HEADINGS = [
  "call the clinic if",
  "call if",
  "call your clinic if",
  "call the doctor if",
  "call your doctor if",
  "seek care if",
  "when to seek care",
  "get help if",
  "go to the emergency department if",
  "warning signs",
  "return precautions",
  "red flags",
];

const FOLLOW_HEADINGS = [
  "follow-up",
  "follow up",
  "followup",
  "follow up appointment",
  "follow-up appointment",
  "next appointment",
  "return to clinic",
  "return appointment",
];

const MISSED_HEADINGS = ["missed dose", "missed doses", "if you miss a dose", "if a dose is missed"];

const PHONE_HEADINGS = ["questions", "clinic phone", "contact"];

const DOSE_AT = new RegExp(String.raw`(\d+(?:\.\d+)?)\s*(?:${UNIT}\b|%)`, "i");

const MEDICINE_HINT =
  /\b(mg|mcg|ml|iu|units?|puffs?|tablet|capsule|daily|twice|dose|take|mouth|hold|taper|apply)\b|%/i;

const HOLD_LINE =
  /^(?:please\s+)?(?:hold|withhold|stop(?:\s+taking)?|do not take|don't take|discontinue)\b/i;

const HOLD_SKIP = /\b(two doses|the next dose|double|missed dose)\b/i;

const INLINE_ALLERGY =
  /^(?:patient\s+)?(?:known\s+)?(?:drug\s+)?allerg(?:y|ies)\s*[:\-]?\s+(.+)$/i;

const INLINE_STOP =
  /^(?:please\s+)?(?:hold|withhold|on hold|held medicines|discontinue|discontinued(?:\s+medicines|\s+medications)?|medicines to stop|do not take)\s*[:\-]\s*(.+)$/i;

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

  const considerMedicine = (textLine: string, lineNumber: number) => {
    const parsed = parseMedicineLine(textLine, lineNumber);
    if (parsed && "reason" in parsed) {
      problems.push({ lineNumber, text: textLine, reason: parsed.reason });
      return;
    }
    if (parsed) {
      const earlier = plan.medicines.find((item) => namesMatch(item.name, parsed.name));
      if (earlier) {
        const sameClaim = sameMedicineClaim(earlier, parsed);
        if (!sameClaim) {
          plan.medicines = plan.medicines.filter((item) => item !== earlier);
          problems.push({
            lineNumber: earlier.source.lineNumber,
            text: earlier.source.text,
            reason: "This medicine is listed with two different doses or directions. Neither line was kept.",
          });
          problems.push({
            lineNumber,
            text: textLine,
            reason: "This medicine is listed with two different doses or directions. Neither line was kept.",
          });
          return;
        }
        problems.push({
          lineNumber,
          text: textLine,
          reason: "This medicine name appears more than once. The later line was left off the card.",
        });
        return;
      }
      plan.medicines.push(parsed);
      return;
    }
    if (section === "medicines" || looksLikeMedicine(textLine)) {
      problems.push({
        lineNumber,
        text: textLine,
        reason: refusalReason(textLine),
      });
    }
  };

  lines.forEach((raw, index) => {
    const lineNumber = index + 1;
    const textLine = collapseSpace(raw);
    if (!textLine) return;

    const inlineAllergy = textLine.match(INLINE_ALLERGY);
    if (inlineAllergy?.[1]) {
      plan.allergies.push({ text: stripBullet(inlineAllergy[1]), lineNumber });
      return;
    }

    const heading = headingOf(textLine);
    if (heading) {
      section = heading;
      if (heading === "medicines") sawMedicineHeading = true;
      return;
    }

    const inlineStop = textLine.match(INLINE_STOP);
    if (inlineStop?.[1]) {
      section = "stop";
      plan.stopped.push({ text: stripBullet(textLine), lineNumber });
      return;
    }

    if (isHoldInstruction(textLine, section)) {
      plan.stopped.push({ text: stripBullet(textLine), lineNumber });
      return;
    }

    const openSection = section === "none" || section === "other";
    if (section === "medicines" || (openSection && !sawMedicineHeading && looksLikeMedicine(textLine))) {
      considerMedicine(textLine, lineNumber);
      return;
    }

    if (section === "stop") {
      plan.stopped.push({ text: stripBullet(textLine), lineNumber });
      return;
    }
    if (section === "allergy") {
      if (looksLikeMedicine(textLine)) {
        considerMedicine(textLine, lineNumber);
        return;
      }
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

  withholdConflictedMedicines(plan, problems);

  if (plan.medicines.length === 0) {
    if (plan.stopped.length > 0 || plan.allergies.length > 0 || problems.length > 0) {
      return {
        status: "CHECK",
        plan,
        problems:
          problems.length > 0
            ? problems
            : [
                {
                  lineNumber: 1,
                  text: nonempty[0] ?? "",
                  reason: "No medicine line had both a name and a dose with a unit. The card kept the stop and allergy lines only.",
                },
              ],
      };
    }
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

function parseMedicineLine(line: string, lineNumber: number): Medicine | { reason: string } | null {
  if (
    hasAmbiguousNumber(line) ||
    hasDoseRange(line) ||
    distinctDoseKeys(line).length > 1 ||
    hasRateDose(line) ||
    hasTaper(line) ||
    hasWeightDose(line) ||
    hasFractionalDose(line) ||
    hasCountedTablets(line) ||
    hasNegativeDose(line) ||
    hasPatchWithoutRate(line)
  ) {
    return { reason: refusalReason(line) };
  }
  const hit = findDoseHits(line)[0];
  const name = nameBeforeDose(line) ?? nameAfterDose(line);
  if (!hit || !name) return null;
  if (hit.dose.unit === "ml" && !hit.concentration) {
    return { reason: "This line gives a liquid volume with no concentration. No dose was chosen." };
  }
  if (isBannedName(name)) return null;
  return {
    name,
    dose: hit.dose,
    concentration: hit.concentration,
    form: quotedForm(line),
    directions: directionsAfterDose(line),
    timing: quotedTiming(line),
    source: { text: line, lineNumber },
  };
}

function refusalReason(line: string): string {
  if (hasAmbiguousNumber(line)) {
    return "This line writes a dose with a comma that can be read two ways. No dose was chosen.";
  }
  if (hasDoseRange(line)) {
    return "This line gives a dose range or two strengths. No single dose was chosen.";
  }
  if (hasWeightDose(line)) {
    return "This line gives a weight-based dose. No single dose was chosen.";
  }
  if (hasRateDose(line) || hasPatchWithoutRate(line)) {
    return "This line gives a rate, not a single dose. No dose was chosen.";
  }
  if (hasTaper(line)) {
    return "This line describes a changing dose. No single dose was chosen.";
  }
  if (hasFractionalDose(line) || hasCountedTablets(line)) {
    return "This line gives a tablet count or a fraction of a dose. No single dose was chosen.";
  }
  if (hasNegativeDose(line)) {
    return "This line does not give a usable dose number. No dose was chosen.";
  }
  if (distinctDoseKeys(line).length > 1) {
    return "This line names more than one dose. No dose was chosen.";
  }
  return "This line looks like a medicine, but the name, dose, or unit is incomplete. No dose was guessed.";
}

function nameBeforeDose(line: string): string | null {
  const scanned = scanText(line).text;
  const match = scanned.match(DOSE_AT);
  if (!match || match.index === undefined) return null;
  let prefix = scanned.slice(0, match.index).trim();
  prefix = prefix.replace(/^\d+[\).\:-]\s*/, "");
  prefix = prefix.replace(/^(?:please\s+)?(?:take|continue|start|give|use|restart|resume)\s+/i, "");
  prefix = prefix.replace(/\b(?:tablets?|capsules?|liquid|solution|suspension|syrup|inhalers?|puffs?|patch(?:es)?)\b/gi, " ");
  prefix = prefix.replace(/\b(?:of|take|restart|resume)\b/gi, " ");
  const words = collapseSpace(prefix)
    .split(" ")
    .filter((word) => /^[A-Za-z][A-Za-z0-9-]*$/.test(word));
  if (words.length === 0) return null;
  const nameWords = words.slice(-4);
  while (nameWords.length > 1 && isBannedName(nameWords[0] ?? "")) nameWords.shift();
  const name = nameWords.join(" ");
  if (!name || isBannedName(name) || (nameWords[0]?.length ?? 0) < 3) return null;
  return name;
}

function nameAfterDose(line: string): string | null {
  const scanned = scanText(line).text;
  const match = scanned.match(DOSE_AT);
  if (!match || match.index === undefined) return null;
  const rest = collapseSpace(
    scanned
      .slice(match.index + match[0].length)
      .replace(/^\/\s*\d+(?:\.\d+)?\s*(?:ml|millilit(?:er|re)s?)/i, ""),
  );
  const words = rest
    .split(" ")
    .filter((word) => /^[A-Za-z][A-Za-z0-9-]*$/.test(word))
    .filter((word) => !/^(by|mouth|once|twice|daily|with|meals|as|needed|at|bedtime|in|the|morning|evening|under|skin|inhaled|take|tablet|tablets|capsule|capsules)$/i.test(word));
  if (words.length === 0) return null;
  const nameWords = words.slice(0, 4);
  const name = nameWords.join(" ");
  if (!name || isBannedName(name) || (nameWords[0]?.length ?? 0) < 3) return null;
  return name;
}

function directionsAfterDose(line: string): string {
  const scanned = scanText(line).text;
  const match = scanned.match(DOSE_AT);
  if (!match || match.index === undefined) return "";
  return collapseSpace(scanned.slice(match.index + match[0].length).replace(/^\/\s*\d+(?:\.\d+)?\s*(?:ml|millilit(?:er|re)s?)/i, ""));
}

function sameMedicineClaim(left: Medicine, right: Medicine): boolean {
  return (
    left.dose.raw === right.dose.raw &&
    (left.concentration?.raw ?? "") === (right.concentration?.raw ?? "") &&
    (left.form ?? "") === (right.form ?? "") &&
    (left.timing ?? "") === (right.timing ?? "")
  );
}

function isHoldInstruction(line: string, section: Section): boolean {
  if (section === "missed" || section === "call" || section === "follow" || section === "phone") return false;
  if (section === "stop") return false;
  const text = line.replace(/^\d+[\).\:-]\s*/, "");
  if (!HOLD_LINE.test(text) || HOLD_SKIP.test(text)) return false;
  return /[A-Za-z]{3,}/.test(text);
}

function withholdConflictedMedicines(plan: Plan, problems: SheetProblem[]): void {
  const kept: Medicine[] = [];
  for (const medicine of plan.medicines) {
    const allergy = allergyLineFor(plan, medicine.name);
    const stopped = stoppedLineFor(plan, medicine.name);
    if (allergy || stopped) {
      problems.push({
        lineNumber: medicine.source.lineNumber,
        text: medicine.source.text,
        reason: allergy
          ? "This medicine matches an allergy line on the same sheet. It was left off the card. No dose was chosen."
          : "This medicine is also listed under stop. It was left off the card. No dose was chosen.",
      });
      continue;
    }
    kept.push(medicine);
  }
  plan.medicines = kept;
}

function isBannedName(name: string): boolean {
  const key = normalizeName(name);
  return ["patient", "date", "clinic", "phone", "follow", "call", "stop", "take", "restart", "resume"].includes(key);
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
  if (!normalizeName(name)) return undefined;
  return plan.allergies.find((line) => {
    const lineKey = normalizeName(line.text);
    if (!lineKey || /^(nkda|nka|none|no known|no allergies)\b/.test(lineKey)) return false;
    return allergyLineMatches(line.text, name);
  });
}
