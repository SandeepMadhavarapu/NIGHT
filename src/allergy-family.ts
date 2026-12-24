import { canonicalName, lineMentionsName } from "./aliases.ts";
import { normalizeName } from "./normalize.ts";

type Family = {
  names: string[];
  members: string[];
};

const FAMILIES: Family[] = [
  {
    names: ["penicillin", "penicillins"],
    members: [
      "penicillin",
      "amoxicillin",
      "ampicillin",
      "flucloxacillin",
      "phenoxymethylpenicillin",
      "co amoxiclav",
      "augmentin",
    ],
  },
  {
    names: ["nsaid", "nsaids"],
    members: ["ibuprofen", "naproxen", "diclofenac"],
  },
  {
    names: ["sulfa", "sulpha", "sulfonamide", "sulfonamides"],
    members: ["sulfamethoxazole", "sulphamethoxazole", "co trimoxazole", "bactrim"],
  },
];

export function allergyLineMatches(line: string, medicineName: string): boolean {
  if (lineMentionsName(line, medicineName)) return true;
  const lineKey = normalizeName(line);
  if (!lineKey) return false;
  const keys = familyKeys(medicineName);
  return keys.some((key) => mentionsKey(lineKey, key));
}

function familyKeys(name: string): string[] {
  const canon = canonicalName(name);
  const keys = new Set<string>([canon, normalizeName(name)]);
  for (const family of FAMILIES) {
    if (family.members.includes(canon) || family.names.includes(canon)) {
      for (const item of family.names) keys.add(item);
      for (const item of family.members) keys.add(item);
    }
  }
  return [...keys].filter(Boolean);
}

function mentionsKey(lineKey: string, key: string): boolean {
  return (
    lineKey === key ||
    lineKey.startsWith(`${key} `) ||
    lineKey.includes(` ${key} `) ||
    lineKey.endsWith(` ${key}`)
  );
}
