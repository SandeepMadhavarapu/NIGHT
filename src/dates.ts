import { collapseSpace, splitLines } from "./normalize.ts";
import type { CitedLine } from "./types.ts";

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

export function parseSheetDate(text: string): CitedLine | null {
  const lines = splitLines(text);
  for (let index = 0; index < lines.length; index += 1) {
    const line = collapseSpace(lines[index] ?? "");
    const match = line.match(/^date\s*:\s*(.+)$/i);
    if (!match) continue;
    return { text: line, lineNumber: index + 1 };
  }
  return null;
}

export function parseFlexibleDate(value: string): Date | null {
  const text = collapseSpace(value);
  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) return utcDate(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const named = text.match(/\b(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\b/);
  if (named) {
    const month = MONTHS[named[2]?.toLowerCase() ?? ""];
    if (month === undefined) return null;
    return utcDate(Number(named[3]), month, Number(named[1]));
  }
  const slash = text.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (slash) {
    const first = Number(slash[1]);
    const second = Number(slash[2]);
    const year = Number(slash[3]);
    if (first > 12 && second <= 12) return utcDate(year, second - 1, first);
    if (second > 12 && first <= 12) return utcDate(year, first - 1, second);
  }
  return null;
}

export function parseExpiry(text: string): Date | null {
  const textLine = collapseSpace(text);
  const numeric = textLine.match(/\b(?:exp(?:iry|ires)?|use by)\s*[:\-]?\s*(\d{1,2})[\/\-](\d{4}|\d{2})\b/i);
  if (numeric) {
    const month = Number(numeric[1]);
    let year = Number(numeric[2]);
    if (year < 100) year += 2000;
    if (month < 1 || month > 12) return null;
    return endOfMonth(year, month - 1);
  }
  const named = textLine.match(/\b(?:exp(?:iry|ires)?|use by)\s*[:\-]?\s*(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\b/i);
  if (!named) return null;
  const month = MONTHS[named[2]?.toLowerCase() ?? ""];
  if (month === undefined) return null;
  return utcDate(Number(named[3]), month, Number(named[1]));
}

export function isExpired(expiry: Date, sheetDate: Date): boolean {
  return expiry.getTime() < sheetDate.getTime();
}

function utcDate(year: number, month: number, day: number): Date | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  const date = new Date(Date.UTC(year, month, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day) return null;
  return date;
}

function endOfMonth(year: number, month: number): Date {
  return new Date(Date.UTC(year, month + 1, 0));
}
