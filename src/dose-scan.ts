import { parseDose } from "./normalize.ts";
import type { Dose } from "./types.ts";

const UNIT =
  "mg|mcg|ug|g|ml|iu|milligrams?|micrograms?|grams?|millilit(?:er|re)s?|units?";

const DOSE_TOKEN = new RegExp(
  String.raw`(\d+(?:\.\d+)?)\s*(${UNIT})\b(?:\s*\/\s*(\d+(?:\.\d+)?)\s*(ml|millilit(?:er|re)s?))?`,
  "gi",
);

const RANGE = new RegExp(
  String.raw`(\d+(?:\.\d+)?)\s*(?:${UNIT})?\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*(${UNIT})\b`,
  "i",
);

export type DoseHit = {
  dose: Dose;
  concentration: { perValue: number; perUnit: "ml"; raw: string } | null;
};

const RATE = /\b\d+(?:\.\d+)?\s*(?:mg|mcg|ug|g|iu|milligrams?|micrograms?|grams?|units?)\s*(?:\/\s*(?:hr|hour|h)\b|per hour\b)/i;

const TAPER = /\b(taper(?:ing)?|reduce to|increase to|followed by)\b/i;

export function hasDoseRange(line: string): boolean {
  return RANGE.test(line);
}

export function hasRateDose(line: string): boolean {
  return RATE.test(line);
}

export function hasTaper(line: string): boolean {
  return TAPER.test(line);
}

export function findDoseHits(line: string): DoseHit[] {
  const hits: DoseHit[] = [];
  const pattern = new RegExp(DOSE_TOKEN.source, "gi");
  for (const match of line.matchAll(pattern)) {
    const dose = parseDose(Number(match[1]), match[2] ?? "");
    if (!dose) continue;
    const perValue = match[3] ? Number(match[3]) : null;
    const concentration =
      perValue && Number.isFinite(perValue) && perValue > 0
        ? { perValue, perUnit: "ml" as const, raw: `${trim(perValue)} ml` }
        : null;
    hits.push({ dose, concentration });
  }
  return hits;
}

export function doseKey(hit: DoseHit): string {
  const concentration = hit.concentration ? `/${hit.concentration.raw}` : "";
  return `${hit.dose.raw}${concentration}`;
}

export function distinctDoseKeys(line: string): string[] {
  return [...new Set(findDoseHits(line).map(doseKey))];
}

function trim(value: number): string {
  return Number.isInteger(value) ? String(value) : String(value);
}
