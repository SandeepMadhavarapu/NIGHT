import { ingredientKey, sameIngredient } from "./ingredients.ts";
import { normalizeName } from "./normalize.ts";

type CacheEntry = { key: string; source: "local" | "rxnorm" | "unknown" };

const cache = new Map<string, CacheEntry>();

export async function resolveDrugKey(name: string): Promise<CacheEntry> {
  const local = ingredientKey(name);
  const normalized = normalizeName(name);
  if (!normalized) return { key: "", source: "unknown" };
  if (local && local !== normalized) {
    const entry = { key: local, source: "local" as const };
    cache.set(normalized, entry);
    return entry;
  }
  const cached = cache.get(normalized);
  if (cached) return cached;

  try {
    const rxcui = await lookupRxcui(name);
    if (!rxcui) {
      const unknown = { key: normalized, source: "unknown" as const };
      cache.set(normalized, unknown);
      return unknown;
    }
    const ingredient = await lookupIngredient(rxcui);
    if (!ingredient) {
      const unknown = { key: normalized, source: "unknown" as const };
      cache.set(normalized, unknown);
      return unknown;
    }
    const key = ingredientKey(ingredient) || normalizeName(ingredient);
    const entry = { key, source: "rxnorm" as const };
    cache.set(normalized, entry);
    return entry;
  } catch {
    const fallback = { key: local || normalized, source: "unknown" as const };
    cache.set(normalized, fallback);
    return fallback;
  }
}

export async function drugsMatch(left: string, right: string): Promise<boolean> {
  if (sameIngredient(left, right)) return true;
  const a = await resolveDrugKey(left);
  const b = await resolveDrugKey(right);
  if (a.source === "unknown" && b.source === "unknown") return false;
  return Boolean(a.key) && a.key === b.key;
}

export async function lookupNdcProduct(code: string): Promise<{ name: string; strength: string; bottleText: string } | null> {
  const digits = code.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 11) return null;
  const ndc = digits.length === 10 ? digits.padStart(11, "0") : digits;
  try {
    const response = await fetch(`https://rxnav.nlm.nih.gov/REST/ndcstatus.json?ndc=${ndc}`);
    if (!response.ok) return null;
    const data = (await response.json()) as { ndcStatus?: { conceptName?: string; status?: string } };
    const concept = data.ndcStatus?.conceptName?.trim();
    if (!concept) return null;
    const strength = concept.match(/(\d+(?:\.\d+)?)\s*(MG|MCG|G|ML|UNT|%)/i);
    const name = concept.replace(/\s+\d.*$/, "").replace(/\s+(Oral|Tablet|Capsule|Injection).*$/i, "").trim();
    if (!name || !strength) return null;
    const unit = strength[2]?.toUpperCase() === "UNT" ? "unit" : strength[2]?.toLowerCase() ?? "";
    const label = unit === "%" ? `${strength[1]}%` : `${strength[1]} ${unit}`;
    return {
      name,
      strength: label,
      bottleText: `${name.toUpperCase()} ${label.toUpperCase()}`,
    };
  } catch {
    return null;
  }
}

async function lookupRxcui(name: string): Promise<string | null> {
  const response = await fetch(`https://rxnav.nlm.nih.gov/REST/rxcui.json?name=${encodeURIComponent(name)}`);
  if (!response.ok) return null;
  const data = (await response.json()) as { idGroup?: { rxnormId?: string[] } };
  return data.idGroup?.rxnormId?.[0] ?? null;
}

async function lookupIngredient(rxcui: string): Promise<string | null> {
  const response = await fetch(`https://rxnav.nlm.nih.gov/REST/rxcui/${rxcui}/related.json?tty=IN`);
  if (!response.ok) return null;
  const data = (await response.json()) as {
    relatedGroup?: { conceptGroup?: Array<{ conceptProperties?: Array<{ name?: string }> }> };
  };
  const names = (data.relatedGroup?.conceptGroup ?? [])
    .flatMap((group) => group.conceptProperties ?? [])
    .map((item) => item.name?.trim())
    .filter((item): item is string => Boolean(item));
  if (names.length !== 1) return null;
  return names[0] ?? null;
}
