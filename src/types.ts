export type CitedLine = {
  text: string;
  lineNumber: number;
};

export type Dose = {
  value: number;
  unit: "mg" | "mcg" | "g" | "ml" | "unit" | "%" | "puff";
  raw: string;
};

export type Concentration = {
  perValue: number;
  perUnit: "ml";
  raw: string;
};

export type Medicine = {
  name: string;
  dose: Dose;
  concentration: Concentration | null;
  form: string | null;
  directions: string;
  timing: string | null;
  source: CitedLine;
};

export type Plan = {
  medicines: Medicine[];
  stopped: CitedLine[];
  allergies: CitedLine[];
  callIf: CitedLine[];
  followUp: CitedLine | null;
  missedDose: CitedLine | null;
  phone: CitedLine | null;
  sheetDate: CitedLine | null;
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
  concentration: Concentration | null;
  form: string | null;
  ambiguousDose: boolean;
  source: string;
};

export type BagVerdictKind =
  | "MATCH"
  | "DIFFERENT_DOSE"
  | "NOT_ON_SHEET"
  | "MISSING_FROM_BAG"
  | "UNREADABLE"
  | "DOSE_UNREADABLE"
  | "STOPPED"
  | "ALLERGY_CONFLICT"
  | "DUPLICATE"
  | "EXPIRED"
  | "LABEL_CONFLICT"
  | "FORM_MISMATCH"
  | "SCHEDULE_CONFLICT"
  | "CONCENTRATION_MISMATCH"
  | "ROUTE_MISMATCH"
  | "FOOD_CONFLICT";

export type BagVerdict = {
  kind: BagVerdictKind;
  bottleText: string;
  medicineName: string | null;
  sheetLine: CitedLine | null;
  detail: string;
};

export type NightCardKind =
  | "medicine"
  | "stop"
  | "allergy"
  | "call"
  | "follow"
  | "missed"
  | "phone"
  | "check"
  | "refuse"
  | "silent";

export type NightCardItem = {
  kind: NightCardKind;
  heading: string;
  body: string;
  citation: CitedLine | null;
  timing: string | null;
  doseLabel: string | null;
};

export type BagSummary = {
  match: number;
  differentDose: number;
  notOnSheet: number;
  missing: number;
  stopped: number;
  allergy: number;
  duplicate: number;
  unreadable: number;
  doseUnreadable: number;
  expired: number;
  labelConflict: number;
  formMismatch: number;
  scheduleConflict: number;
  concentrationMismatch: number;
  routeMismatch: number;
  foodConflict: number;
  safeToFollowSheet: boolean;
};
