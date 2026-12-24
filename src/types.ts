export type CitedLine = {
  text: string;
  lineNumber: number;
};

export type Dose = {
  value: number;
  unit: "mg" | "mcg" | "g" | "ml" | "unit";
  raw: string;
};

export type Medicine = {
  name: string;
  dose: Dose;
  directions: string;
  source: CitedLine;
};

export type Plan = {
  medicines: Medicine[];
  stopped: CitedLine[];
  callIf: CitedLine[];
  followUp: CitedLine | null;
  missedDose: CitedLine | null;
  phone: CitedLine | null;
};

export type SheetProblem = {
  lineNumber: number;
  text: string;
  reason: string;
};

export type SheetResult =
  | { status: "READY"; plan: Plan; problems: [] }
  | { status: "CHECK"; plan: Plan; problems: SheetProblem[] }
  | { status: "UNREADABLE"; reason: string; problems: SheetProblem[] };

export type BottleClaim = {
  name: string;
  dose: Dose | null;
  source: string;
};

export type BagVerdictKind =
  | "MATCH"
  | "DIFFERENT_DOSE"
  | "NOT_ON_SHEET"
  | "MISSING_FROM_BAG"
  | "UNREADABLE"
  | "DOSE_UNREADABLE";

export type BagVerdict = {
  kind: BagVerdictKind;
  bottleText: string;
  medicineName: string | null;
  sheetLine: CitedLine | null;
  detail: string;
};

export type NightCardItem = {
  heading: string;
  body: string;
  citation: CitedLine | null;
};
