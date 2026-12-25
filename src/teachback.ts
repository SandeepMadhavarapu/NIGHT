import { namesMatch } from "./aliases.ts";
import { doseNumberOnLine } from "./dose-scan.ts";
import type { NightCardItem } from "./types.ts";

export type TeachBackResult = {
  status: "MATCHED" | "CLARIFY";
  detail: string;
  missing: string[];
};

export function checkTeachBack(item: NightCardItem, explanation: string): TeachBackResult {
  const said = explanation.replace(/\s+/g, " ").trim();
  if (!said) {
    return {
      status: "CLARIFY",
      detail: "No explanation was given. The sheet line still stands. The plan was not marked understood.",
      missing: ["explanation"],
    };
  }
  if (!item.citation) {
    return {
      status: "CLARIFY",
      detail: "This card line has no sheet citation. The plan was not marked understood.",
      missing: ["citation"],
    };
  }

  const missing: string[] = [];
  if (item.doseLabel) {
    const value = Number(item.doseLabel.replace(/[^\d.]/g, " ").trim().split(" ")[0]);
    if (!Number.isFinite(value) || !doseNumberOnLine(said, value)) missing.push(item.doseLabel);
  }
  if (item.kind === "medicine" && !mentionsMedicine(said, item.heading)) {
    missing.push(item.heading);
  }
  if (item.kind === "call" || item.kind === "stop" || item.kind === "allergy" || item.kind === "missed") {
    const tokens = item.citation.text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length >= 4)
      .slice(0, 4);
    if (tokens.length > 0 && !tokens.some((word) => said.toLowerCase().includes(word))) {
      missing.push(item.citation.text);
    }
  }

  if (missing.length > 0) {
    return {
      status: "CLARIFY",
      detail: "The explanation missed a quoted sheet fact. Ask again. The plan was not marked understood.",
      missing,
    };
  }
  return {
    status: "MATCHED",
    detail: "The explanation repeated the quoted sheet facts. This is not a clinical sign-off.",
    missing: [],
  };
}

function mentionsMedicine(said: string, name: string): boolean {
  if (said.toLowerCase().includes(name.toLowerCase())) return true;
  return said.split(/[^A-Za-z0-9-]+/).some((word) => word.length >= 3 && namesMatch(word, name));
}
