import type { NightCardItem } from "./types.ts";

export function spokenCard(card: NightCardItem[]): string {
  return card
    .map((item) => {
      const cite = item.citation ? ` Sheet line ${item.citation.lineNumber}.` : "";
      const body = item.body.replace(/\.+$/, "");
      return `${item.heading}. ${body}.${cite}`;
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}
