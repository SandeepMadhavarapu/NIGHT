export type Route = "oral" | "injection" | "inhaled" | "topical" | "sublingual";
export type FoodMark = "with-food" | "empty";

export function quotedRoute(line: string): Route | null {
  const text = line.toLowerCase();
  if (/\b(under the tongue|sublingual)\b/.test(text)) return "sublingual";
  if (/\b(under the skin|subcutaneous|inject(?:ion|ed)?)\b/.test(text)) return "injection";
  if (/\b(inhale[dr]?|puffs?)\b/.test(text)) return "inhaled";
  if (/\b(apply|topical|to the skin|on the skin)\b/.test(text)) return "topical";
  if (/\b(by mouth|oral(?:ly)?|po)\b/.test(text)) return "oral";
  return null;
}

export function routesConflict(sheetLine: string, bottleLine: string): boolean {
  const sheet = quotedRoute(sheetLine);
  const bottle = quotedRoute(bottleLine);
  return Boolean(sheet && bottle && sheet !== bottle);
}

export function foodMark(line: string): FoodMark | null {
  const text = line.toLowerCase();
  if (/\b(empty stomach|before food|before meals|on an empty stomach)\b/.test(text)) return "empty";
  if (/\b(with food|with meals|after food|after meals)\b/.test(text)) return "with-food";
  return null;
}

export function foodsConflict(sheetLine: string, bottleLine: string): boolean {
  const sheet = foodMark(sheetLine);
  const bottle = foodMark(bottleLine);
  return Boolean(sheet && bottle && sheet !== bottle);
}
