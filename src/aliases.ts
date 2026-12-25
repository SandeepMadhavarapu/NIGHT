import { ingredientNames, sameIngredient } from "./ingredients.ts";
import { normalizeName } from "./normalize.ts";

const ALIASES: Record<string, string> = {
  lasix: "furosemide",
  frusemide: "furosemide",
  glucophage: "metformin",
  ventolin: "salbutamol",
  albuterol: "salbutamol",
  tylenol: "paracetamol",
  acetaminophen: "paracetamol",
  nitroglycerin: "glyceryl trinitrate",
  gtn: "glyceryl trinitrate",
  advil: "ibuprofen",
  nurofen: "ibuprofen",
  coumadin: "warfarin",
  lipitor: "atorvastatin",
  prilosec: "omeprazole",
  norvasc: "amlodipine",
  synthroid: "levothyroxine",
  augmentin: "amoxicillin clavulanate",
};

const FORM_SUFFIX = /\b(sr|xr|xl|er|cr|ec|la|sr tablet|extended release)\b/g;

export function canonicalName(name: string): string {
  const key = normalizeName(name).replace(FORM_SUFFIX, " ").replace(/\s+/g, " ").trim();
  return ALIASES[key] ?? key;
}

export function namesMatch(left: string, right: string): boolean {
  const a = canonicalName(left);
  const b = canonicalName(right);
  if (Boolean(a) && a === b) return true;
  return sameIngredient(left, right);
}

export function lineMentionsName(line: string, name: string): boolean {
  const lineKey = normalizeName(line);
  if (!lineKey) return false;
  for (const key of mentionKeys(name)) {
    if (
      lineKey === key ||
      lineKey.startsWith(`${key} `) ||
      lineKey.includes(` ${key} `) ||
      lineKey.endsWith(` ${key}`)
    ) {
      return true;
    }
  }
  return false;
}

function mentionKeys(name: string): string[] {
  const canon = canonicalName(name);
  const keys = new Set<string>([normalizeName(name), canon]);
  for (const [alias, target] of Object.entries(ALIASES)) {
    if (target === canon) keys.add(alias);
  }
  for (const ingredient of ingredientNames(name)) keys.add(ingredient);
  return [...keys].filter(Boolean);
}
