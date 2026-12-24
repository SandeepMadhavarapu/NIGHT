import { distinctDoseKeys, findDoseHits, hasDoseRange } from "./dose-scan.ts";
import { quotedForm } from "./form.ts";
import { collapseSpace } from "./normalize.ts";
import type { BottleClaim } from "./types.ts";

const NAME_BEFORE_DOSE =
  /\b([A-Za-z][A-Za-z0-9-]{2,}(?:\s+[A-Za-z][A-Za-z0-9-]{1,}){0,3})\s+\d+(?:\.\d+)?\s*(?:mg|mcg|ug|g|ml|milligrams?|micrograms?|grams?|millilit(?:er|re)s?|units?)\b/i;

const SKIP_NAME = /^(take|tablet|tablets|capsule|capsules|the|and|for|with|exp|use)$/i;

export function parseBottle(text: string): BottleClaim | { unreadable: true; reason: string; source: string } {
  const source = collapseSpace(text);
  if (!source) {
    return { unreadable: true, reason: "The bottle photo has no readable text.", source };
  }
  const letters = source.replace(/[^A-Za-z]/g, "");
  if (letters.length < 4) {
    return { unreadable: true, reason: "The bottle text is too short to name a medicine.", source };
  }

  const nameMatch = source.match(NAME_BEFORE_DOSE) ?? firstName(source);
  if (!nameMatch) {
    return { unreadable: true, reason: "No medicine name could be read from the bottle.", source };
  }

  const hits = findDoseHits(source);
  const ambiguousDose = hasDoseRange(source) || distinctDoseKeys(source).length > 1;
  const hit = !ambiguousDose && hits.length === 1 ? hits[0] : null;
  return {
    name: nameMatch[1],
    dose: hit?.dose ?? null,
    concentration: hit?.concentration ?? null,
    form: quotedForm(source),
    ambiguousDose,
    source,
  };
}

function firstName(source: string): RegExpMatchArray | null {
  for (const match of source.matchAll(/\b([A-Za-z][A-Za-z-]{2,})\b/g)) {
    if (!SKIP_NAME.test(match[1] ?? "")) return match;
  }
  return null;
}
