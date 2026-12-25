import { quotedTiming } from "./timing.ts";

export type FormClass = "solid" | "liquid" | "inhaled";

export function quotedForm(line: string): string | null {
  const match = line.match(/\b(tablets?|capsules?|liquid|solution|suspension|syrup|inhalers?|puffs?|patch(?:es)?)\b/i);
  return match ? match[0] : null;
}

export function formClass(line: string): FormClass | null {
  if (/\b\d+(?:\.\d+)?\s*(?:mg|mcg|ug|g|milligrams?|micrograms?|grams?)\s*\/\s*\d/i.test(line)) return "liquid";
  const form = quotedForm(line)?.toLowerCase() ?? "";
  if (/tablet|capsule/.test(form)) return "solid";
  if (/liquid|solution|suspension|syrup/.test(form)) return "liquid";
  if (/inhaler|puff/.test(form)) return "inhaled";
  if (/patch/.test(form)) return "solid";
  if (/\binhaled\b/i.test(line)) return "inhaled";
  return null;
}

export function schedulesConflict(sheetLine: string, bottleLine: string): boolean {
  const sheet = scheduleMarks(sheetLine);
  const bottle = scheduleMarks(bottleLine);
  if (sheet.frequency && bottle.frequency && sheet.frequency !== bottle.frequency) return true;
  if (sheet.when && bottle.when && sheet.when !== bottle.when) return true;
  return false;
}

function scheduleMarks(line: string): { frequency: string | null; when: string | null } {
  const timing = quotedTiming(line)?.toLowerCase() ?? line.toLowerCase();
  let frequency: string | null = null;
  if (/\b(as needed|prn)\b/.test(timing)) frequency = "as-needed";
  else if (/\b(four times daily|qid)\b/.test(timing)) frequency = "four";
  else if (/\b(three times daily|tid)\b/.test(timing)) frequency = "three";
  else if (/\b(twice daily|bid)\b/.test(timing)) frequency = "twice";
  else if (/\b(once daily|once a day|od|qday|qd)\b/.test(timing)) frequency = "once";
  else {
    const every = timing.match(/\bevery (\d+) hours\b/);
    if (every) frequency = `every-${every[1]}`;
  }

  let when: string | null = null;
  if (/\b(at night|in the evening|at bedtime|qhs|hs)\b/.test(timing)) when = "night";
  else if (/\bin the morning\b/.test(timing)) when = "morning";
  return { frequency, when };
}
