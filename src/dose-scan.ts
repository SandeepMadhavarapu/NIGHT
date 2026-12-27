import { parseDose } from "./normalize.ts";
import type { Dose } from "./types.ts";

export const UNIT =
  "international units?|milligrams?|micrograms?|grams?|millilit(?:er|re)s?|units?|puffs?|mg|mcg|ug|ml|iu|u|g";

const DOSE_TOKEN = new RegExp(
  String.raw`(\d+(?:\.\d+)?)\s*(${UNIT})\b(?:\s*\/\s*(\d+(?:\.\d+)?)\s*(ml|millilit(?:er|re)s?))?`,
  "gi",
);

const PERCENT_TOKEN = /(\d+(?:\.\d+)?)\s*%/g;

const RANGE = new RegExp(
  String.raw`(\d+(?:\.\d+)?)\s*(?:${UNIT}|%)?\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*(?:${UNIT}\b|%)`,
  "i",
);

const SLASH_STRENGTH = new RegExp(
  String.raw`\b\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?\s*(?:${UNIT}\b|%)`,
  "i",
);

const WEIGHT_DOSE = new RegExp(String.raw`\b\d+(?:\.\d+)?\s*(?:${UNIT})\s*\/\s*kg\b`, "i");

export type DoseHit = {
  dose: Dose;
  concentration: { perValue: number; perUnit: "ml"; raw: string } | null;
};

const RATE = new RegExp(
  String.raw`\b\d+(?:\.\d+)?\s*(?:${UNIT})\s*(?:\/\s*(?:hr|hour|h)\b|per hour\b)`,
  "i",
);

const TAPER = /\b(taper(?:ing)?|reduce to|increase to|followed by)\b/i;

const FRACTION =
  /\b(?:\d+\s*\/\s*\d+|half)\s+(?:of\s+)?(?:a\s+)?(?:tablet|tablets|dose)?\b|\bhalf of\b|\b\d+\s*\/\s*\d+\s+of\b/i;

const COUNTED_TABLETS = /\b(?:take\s+)?(\d+(?:\.\d+)?|two|three|four|half)\s+tablets?\b/i;

const NEGATIVE_DOSE = /(?:^|[^\w])-\s*\d/;

export function scanText(line: string): { text: string; ambiguous: boolean } {
  let text = line.replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\u00a0/g, " ");
  // Never parse just the trailing digits of a broken number.
  let ambiguous = /\d(?:\s+[.,]?\s*|[.,]\s+|[.,]{2,})\d/.test(text.replace(/^\s*\d+\.\s+(?=\d)/, ""));
  if (/\d+\.\d+\.\d|\d+[OoIl]+\d/.test(text)) ambiguous = true;
  text = text.replace(/\b[1-9]\d{0,2}(?:,\d{3})+\b/g, (token) => token.replace(/,/g, ""));
  text = text.replace(/\b0,(\d+)\b/g, "0.$1");
  if (/\d,\d/.test(text)) ambiguous = true;
  text = text.replace(/(^|[^\d.])\.(\d+)/g, "$10.$2");
  return { text, ambiguous };
}

export function hasAmbiguousNumber(line: string): boolean {
  return scanText(line).ambiguous;
}

export function hasDoseRange(line: string): boolean {
  const text = scanText(line).text;
  return RANGE.test(text) || SLASH_STRENGTH.test(text);
}

export function hasWeightDose(line: string): boolean {
  return WEIGHT_DOSE.test(scanText(line).text);
}

export function hasRateDose(line: string): boolean {
  return RATE.test(scanText(line).text);
}

export function hasTaper(line: string): boolean {
  return TAPER.test(line);
}

export function hasFractionalDose(line: string): boolean {
  return FRACTION.test(line);
}

export function hasCountedTablets(line: string): boolean {
  const match = line.match(COUNTED_TABLETS);
  if (!match) return false;
  const raw = (match[1] ?? "").toLowerCase();
  if (raw === "half" || raw === "two" || raw === "three" || raw === "four") return true;
  const count = Number(raw);
  return Number.isFinite(count) && count !== 1;
}

export function hasNegativeDose(line: string): boolean {
  return NEGATIVE_DOSE.test(line);
}

export function hasPatchWithoutRate(line: string): boolean {
  return /\bpatch(?:es)?\b/i.test(line) && findDoseHits(line).length > 0 && !hasRateDose(line);
}

export function findDoseHits(line: string): DoseHit[] {
  const scanned = scanText(line);
  if (scanned.ambiguous) return [];
  const hits: DoseHit[] = [];
  const pattern = new RegExp(DOSE_TOKEN.source, "gi");
  for (const match of scanned.text.matchAll(pattern)) {
    const dose = parseDose(Number(match[1]), match[2] ?? "");
    if (!dose) continue;
    const perValue = match[3] ? Number(match[3]) : null;
    const concentration =
      perValue && Number.isFinite(perValue) && perValue > 0
        ? { perValue, perUnit: "ml" as const, raw: `${trim(perValue)} ml` }
        : null;
    hits.push({ dose, concentration });
  }
  for (const match of scanned.text.matchAll(PERCENT_TOKEN)) {
    const dose = parseDose(Number(match[1]), "%");
    if (dose) hits.push({ dose, concentration: null });
  }
  return dropVolumeBesideConcentration(hits);
}

export function doseKey(hit: DoseHit): string {
  const concentration = hit.concentration ? `/${hit.concentration.raw}` : "";
  return `${hit.dose.raw}${concentration}`;
}

export function distinctDoseKeys(line: string): string[] {
  return [...new Set(findDoseHits(line).map(doseKey))];
}

export function doseNumberOnLine(line: string, value: number): boolean {
  const { text: scanned, ambiguous } = scanText(line);
  if (ambiguous) return false;
  const token = trim(value);
  // Match only redundant fractional zeros, never a prefix or a rounded value.
  const zeros = token.includes(".") ? "0*" : "(?:\\.0+)?";
  const pattern = new RegExp(String.raw`(^|[^\d.])${escapeRegExp(token)}${zeros}(?![\d.])`);
  return pattern.test(scanned);
}

export function unitOnLine(line: string, unit: Dose["unit"]): boolean {
  const text = scanText(line).text.toLowerCase();
  const aliases: Record<Dose["unit"], string[]> = {
    mg: ["mg", "milligram", "milligrams"],
    mcg: ["mcg", "ug", "microgram", "micrograms"],
    g: ["g", "gram", "grams"],
    ml: ["ml", "milliliter", "milliliters", "millilitre", "millilitres"],
    unit: ["unit", "units", "iu", "u", "international unit", "international units"],
    "%": ["%"],
    puff: ["puff", "puffs"],
  };
  if (unit === "%") return /%/.test(scanText(line).text);
  return aliases[unit].some((alias) => new RegExp(String.raw`\b${alias}\b`, "i").test(text));
}

function dropVolumeBesideConcentration(hits: DoseHit[]): DoseHit[] {
  const hasConcentration = hits.some((hit) => hit.concentration);
  if (!hasConcentration) return hits;
  return hits.filter((hit) => hit.concentration || hit.dose.unit !== "ml");
}

function trim(value: number): string {
  return Number.isInteger(value) ? String(value) : String(value);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
