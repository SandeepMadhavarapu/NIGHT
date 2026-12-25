import { normalizeName } from "./normalize.ts";

const INGREDIENTS: Record<string, string[]> = {
  paracetamol: ["paracetamol", "acetaminophen", "tylenol"],
  acetaminophen: ["paracetamol", "acetaminophen", "tylenol"],
  furosemide: ["furosemide", "frusemide", "lasix"],
  frusemide: ["furosemide", "frusemide", "lasix"],
  lasix: ["furosemide", "frusemide", "lasix"],
  metformin: ["metformin", "glucophage"],
  glucophage: ["metformin", "glucophage"],
  salbutamol: ["salbutamol", "albuterol", "ventolin"],
  albuterol: ["salbutamol", "albuterol", "ventolin"],
  ventolin: ["salbutamol", "albuterol", "ventolin"],
  "glyceryl trinitrate": ["glyceryl trinitrate", "nitroglycerin", "gtn"],
  nitroglycerin: ["glyceryl trinitrate", "nitroglycerin", "gtn"],
  gtn: ["glyceryl trinitrate", "nitroglycerin", "gtn"],
  ibuprofen: ["ibuprofen", "advil", "nurofen"],
  advil: ["ibuprofen", "advil", "nurofen"],
  nurofen: ["ibuprofen", "advil", "nurofen"],
  warfarin: ["warfarin", "coumadin"],
  coumadin: ["warfarin", "coumadin"],
  atorvastatin: ["atorvastatin", "lipitor"],
  lipitor: ["atorvastatin", "lipitor"],
  omeprazole: ["omeprazole", "prilosec"],
  prilosec: ["omeprazole", "prilosec"],
  amlodipine: ["amlodipine", "norvasc"],
  norvasc: ["amlodipine", "norvasc"],
  levothyroxine: ["levothyroxine", "synthroid"],
  synthroid: ["levothyroxine", "synthroid"],
  "amoxicillin clavulanate": ["amoxicillin clavulanate", "co amoxiclav", "augmentin"],
  "co amoxiclav": ["amoxicillin clavulanate", "co amoxiclav", "augmentin"],
  augmentin: ["amoxicillin clavulanate", "co amoxiclav", "augmentin"],
};

const NSAIDS = ["ibuprofen", "naproxen", "diclofenac", "aspirin", "advil", "nurofen"];

export function ingredientNames(name: string): string[] {
  const key = normalizeName(name);
  if (!key) return [];
  const direct = INGREDIENTS[key];
  if (direct) return [...direct];
  for (const group of Object.values(INGREDIENTS)) {
    if (group.some((known) => key === known || key.startsWith(`${known} `) || key.endsWith(` ${known}`) || key.includes(` ${known} `))) {
      return [...group];
    }
  }
  return [key];
}

export function ingredientKey(name: string): string {
  const names = ingredientNames(name);
  if (names.length === 0) return "";
  return [...names].sort()[0] ?? "";
}

export function sameIngredient(left: string, right: string): boolean {
  const a = ingredientKey(left);
  const b = ingredientKey(right);
  if (!a || !b) return false;
  if (a === b) return true;
  const leftNames = new Set(ingredientNames(left));
  return ingredientNames(right).some((item) => leftNames.has(item));
}

export function isKnownIngredient(name: string): boolean {
  const key = normalizeName(name);
  return Boolean(INGREDIENTS[key]) || Object.values(INGREDIENTS).some((group) => group.some((known) => key.includes(known)));
}

export function isNsaid(name: string): boolean {
  const names = ingredientNames(name);
  return names.some((item) => NSAIDS.includes(item)) || NSAIDS.includes(normalizeName(name));
}

export function isAcetaminophen(name: string): boolean {
  return sameIngredient(name, "paracetamol");
}
