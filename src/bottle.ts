import { collapseSpace, parseDose } from "./normalize.ts";
import type { BottleClaim } from "./types.ts";

const BOTTLE_LINE =
  /\b([A-Za-z][A-Za-z0-9-]{2,}(?:\s+[A-Za-z][A-Za-z0-9-]{1,}){0,3})\s+(\d+(?:\.\d+)?)\s*(mg|mcg|ug|g|ml|milligrams?|micrograms?|grams?|millilit(?:er|re)s?|units?)\b/i;

export function parseBottle(text: string): BottleClaim | { unreadable: true; reason: string; source: string } {
  const source = collapseSpace(text);
  if (!source) {
    return { unreadable: true, reason: "The bottle photo has no readable text.", source };
  }
  const letters = source.replace(/[^A-Za-z]/g, "");
  if (letters.length < 4) {
    return { unreadable: true, reason: "The bottle text is too short to name a medicine.", source };
  }
  const match = source.match(BOTTLE_LINE);
  if (!match) {
    const nameOnly = source.match(/\b([A-Za-z][A-Za-z-]{2,})\b/);
    if (!nameOnly) {
      return { unreadable: true, reason: "No medicine name could be read from the bottle.", source };
    }
    return { name: nameOnly[1], dose: null, source };
  }
  const dose = parseDose(Number(match[2]), match[3]);
  return { name: match[1], dose, source };
}
