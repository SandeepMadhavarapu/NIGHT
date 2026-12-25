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
      "amoxicillin clavulanate",
      "augmentin",
    ],
  },
  {
    names: ["nsaid", "nsaids", "aspirin", "asa", "acetylsalicylic acid"],
    members: ["ibuprofen", "naproxen", "diclofenac", "aspirin", "asa"],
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
    const hit =
      family.members.includes(canon) ||
      family.names.includes(canon) ||
      family.members.some((member) => canon === member || canon.startsWith(`${member} `) || canon.endsWith(` ${member}`) || canon.includes(` ${member} `));
    if (hit) {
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
