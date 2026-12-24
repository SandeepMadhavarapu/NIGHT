import { normalizeName } from "./normalize.ts";

const ALIASES: Record<string, string> = {
  lasix: "furosemide",
  glucophage: "metformin",
  ventolin: "salbutamol",
};

export function canonicalName(name: string): string {
  const key = normalizeName(name);
  return ALIASES[key] ?? key;
}

export function namesMatch(left: string, right: string): boolean {
  const a = canonicalName(left);
  const b = canonicalName(right);
  return Boolean(a) && a === b;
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
  return [...keys].filter(Boolean);
}
