const UNIT_MAP: Record<string, DoseUnit> = {
  mg: "mg",
  milligram: "mg",
  milligrams: "mg",
  mcg: "mcg",
  ug: "mcg",
  microgram: "mcg",
  micrograms: "mcg",
  g: "g",
  gram: "g",
  grams: "g",
  ml: "ml",
  milliliter: "ml",
  milliliters: "ml",
  millilitre: "ml",
  millilitres: "ml",
  unit: "unit",
  units: "unit",
  iu: "unit",
  u: "unit",
  "international unit": "unit",
  "international units": "unit",
  "%": "%",
  percent: "%",
  puff: "puff",
  puffs: "puff",
};

type DoseUnit = "mg" | "mcg" | "g" | "ml" | "unit" | "%" | "puff";

export function collapseSpace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function normalizeName(value: string): string {
  return collapseSpace(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function parseDose(value: number, unitRaw: string): { value: number; unit: DoseUnit; raw: string } | null {
  const unit = UNIT_MAP[unitRaw.toLowerCase()];
  if (!unit || !Number.isFinite(value) || value <= 0) return null;
  const lower = unitRaw.toLowerCase();
  const written =
    unit === "%"
      ? "%"
      : unit === "puff"
        ? value === 1
          ? "puff"
          : "puffs"
        : lower === "iu"
          ? "IU"
          : lower === "u"
            ? "U"
            : lower.startsWith("international")
              ? unitRaw
              : unit;
  return { value, unit, raw: unit === "%" ? `${trimNumber(value)}%` : `${trimNumber(value)} ${written}` };
}

export function dosesEqual(
  left: { value: number; unit: DoseUnit },
  right: { value: number; unit: DoseUnit },
): boolean {
  return left.unit === right.unit && left.value === right.value;
}

export function trimNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(value);
}

export function splitLines(text: string): string[] {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
}
