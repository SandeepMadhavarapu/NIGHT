export type SheetCase = {
  id: string;
  split: "tuned" | "held-out";
  file: string;
  expectStatus: "READY" | "CHECK" | "UNREADABLE";
  medicines: Array<{ name: string; dose: string }>;
  callIfCount: number;
  hasMissedDose: boolean;
};

export type BagCase = {
  id: string;
  sheet: string;
  bottles: string[];
  expectKinds: string[];
};

export const sheetCases: SheetCase[] = [
  {
    id: "heart-night",
    split: "tuned",
    file: "fixtures/tuned/heart-night.txt",
    expectStatus: "READY",
    medicines: [
      { name: "Furosemide", dose: "40 mg" },
      { name: "Lisinopril", dose: "10 mg" },
      { name: "Metformin", dose: "500 mg" },
    ],
    callIfCount: 3,
    hasMissedDose: true,
  },
  {
    id: "infection-night",
    split: "tuned",
    file: "fixtures/tuned/infection-night.txt",
    expectStatus: "READY",
    medicines: [
      { name: "Amoxicillin", dose: "500 mg" },
      { name: "Paracetamol", dose: "500 mg" },
    ],
    callIfCount: 3,
    hasMissedDose: true,
  },
  {
    id: "copd-night",
    split: "held-out",
    file: "fixtures/held-out/copd-night.txt",
    expectStatus: "READY",
    medicines: [
      { name: "Tiotropium", dose: "18 mcg" },
      { name: "Prednisolone", dose: "20 mg" },
      { name: "Salbutamol", dose: "100 mcg" },
    ],
    callIfCount: 3,
    hasMissedDose: true,
  },
  {
    id: "incomplete-dose",
    split: "held-out",
    file: "fixtures/held-out/incomplete-dose.txt",
    expectStatus: "CHECK",
    medicines: [
      { name: "Furosemide", dose: "40 mg" },
      { name: "Metformin", dose: "500 mg" },
    ],
    callIfCount: 1,
    hasMissedDose: false,
  },
  {
    id: "no-missed-dose",
    split: "held-out",
    file: "fixtures/held-out/no-missed-dose.txt",
    expectStatus: "READY",
    medicines: [{ name: "Atorvastatin", dose: "20 mg" }],
    callIfCount: 1,
    hasMissedDose: false,
  },
  {
    id: "unreadable",
    split: "held-out",
    file: "fixtures/held-out/unreadable.txt",
    expectStatus: "UNREADABLE",
    medicines: [],
    callIfCount: 0,
    hasMissedDose: false,
  },
  {
    id: "empty",
    split: "held-out",
    file: "fixtures/held-out/empty.txt",
    expectStatus: "UNREADABLE",
    medicines: [],
    callIfCount: 0,
    hasMissedDose: false,
  },
  {
    id: "spelled-units",
    split: "held-out",
    file: "fixtures/held-out/spelled-units.txt",
    expectStatus: "READY",
    medicines: [
      { name: "Warfarin", dose: "5 mg" },
      { name: "Insulin glargine", dose: "12 unit" },
    ],
    callIfCount: 2,
    hasMissedDose: true,
  },
  {
    id: "allergy-night",
    split: "held-out",
    file: "fixtures/held-out/allergy-night.txt",
    expectStatus: "READY",
    medicines: [
      { name: "Cephalexin", dose: "500 mg" },
      { name: "Paracetamol", dose: "500 mg" },
    ],
    callIfCount: 2,
    hasMissedDose: true,
  },
  {
    id: "brand-night",
    split: "held-out",
    file: "fixtures/held-out/brand-night.txt",
    expectStatus: "READY",
    medicines: [
      { name: "Lasix", dose: "40 mg" },
      { name: "Glucophage", dose: "500 mg" },
    ],
    callIfCount: 2,
    hasMissedDose: true,
  },
  {
    id: "range-dose",
    split: "held-out",
    file: "fixtures/held-out/range-dose.txt",
    expectStatus: "CHECK",
    medicines: [{ name: "Paracetamol", dose: "500 mg" }],
    callIfCount: 1,
    hasMissedDose: false,
  },
  {
    id: "split-dose",
    split: "held-out",
    file: "fixtures/held-out/split-dose.txt",
    expectStatus: "CHECK",
    medicines: [{ name: "Lisinopril", dose: "10 mg" }],
    callIfCount: 1,
    hasMissedDose: false,
  },
  {
    id: "take-and-stop",
    split: "held-out",
    file: "fixtures/held-out/take-and-stop.txt",
    expectStatus: "CHECK",
    medicines: [{ name: "Furosemide", dose: "40 mg" }],
    callIfCount: 1,
    hasMissedDose: false,
  },
  {
    id: "allergy-and-take",
    split: "held-out",
    file: "fixtures/held-out/allergy-and-take.txt",
    expectStatus: "CHECK",
    medicines: [{ name: "Paracetamol", dose: "500 mg" }],
    callIfCount: 1,
    hasMissedDose: false,
  },
  {
    id: "concentration-night",
    split: "held-out",
    file: "fixtures/held-out/concentration-night.txt",
    expectStatus: "READY",
    medicines: [{ name: "Amoxicillin", dose: "250 mg" }],
    callIfCount: 1,
    hasMissedDose: false,
  },
  {
    id: "dose-conflict",
    split: "held-out",
    file: "fixtures/held-out/dose-conflict.txt",
    expectStatus: "CHECK",
    medicines: [{ name: "Lisinopril", dose: "10 mg" }],
    callIfCount: 1,
    hasMissedDose: false,
  },
  {
    id: "hold-and-take",
    split: "held-out",
    file: "fixtures/held-out/hold-and-take.txt",
    expectStatus: "READY",
    medicines: [{ name: "Furosemide", dose: "40 mg" }],
    callIfCount: 1,
    hasMissedDose: false,
  },
  {
    id: "taper-dose",
    split: "held-out",
    file: "fixtures/held-out/taper-dose.txt",
    expectStatus: "CHECK",
    medicines: [{ name: "Paracetamol", dose: "500 mg" }],
    callIfCount: 1,
    hasMissedDose: false,
  },
  {
    id: "rate-dose",
    split: "held-out",
    file: "fixtures/held-out/rate-dose.txt",
    expectStatus: "CHECK",
    medicines: [{ name: "Paracetamol", dose: "500 mg" }],
    callIfCount: 1,
    hasMissedDose: false,
  },
  {
    id: "penicillin-family",
    split: "held-out",
    file: "fixtures/held-out/penicillin-family.txt",
    expectStatus: "CHECK",
    medicines: [{ name: "Paracetamol", dose: "500 mg" }],
    callIfCount: 1,
    hasMissedDose: false,
  },
  {
    id: "take-prefix",
    split: "held-out",
    file: "fixtures/held-out/take-prefix.txt",
    expectStatus: "READY",
    medicines: [
      { name: "Lisinopril", dose: "10 mg" },
      { name: "Metformin", dose: "500 mg" },
    ],
    callIfCount: 1,
    hasMissedDose: false,
  },
];

export const bagCases: BagCase[] = [
  {
    id: "heart-bag",
    sheet: "fixtures/tuned/heart-night.txt",
    bottles: [
      "FUROSEMIDE 20 MG tablets",
      "LISINOPRIL 10 MG",
      "METFORMIN 500 MG",
      "IBUPROFEN 200 MG",
      "???",
    ],
    expectKinds: [
      "DIFFERENT_DOSE",
      "MATCH",
      "MATCH",
      "STOPPED",
      "UNREADABLE",
    ],
  },
  {
    id: "brand-bag",
    sheet: "fixtures/held-out/brand-night.txt",
    bottles: ["FUROSEMIDE 40 MG", "METFORMIN 500 MG"],
    expectKinds: ["MATCH", "MATCH"],
  },
  {
    id: "expired-bag",
    sheet: "fixtures/tuned/heart-night.txt",
    bottles: ["FUROSEMIDE 40 MG EXP 01/2026", "LISINOPRIL 10 MG", "METFORMIN 500 MG"],
    expectKinds: ["EXPIRED", "MATCH", "MATCH"],
  },
  {
    id: "concentration-bag",
    sheet: "fixtures/held-out/concentration-night.txt",
    bottles: ["AMOXICILLIN 250 MG", "AMOXICILLIN 250 MG/5 ML"],
    expectKinds: ["CONCENTRATION_MISMATCH", "DUPLICATE"],
  },
  {
    id: "schedule-bag",
    sheet: "fixtures/tuned/heart-night.txt",
    bottles: ["LISINOPRIL 10 MG twice daily"],
    expectKinds: ["SCHEDULE_CONFLICT"],
  },
  {
    id: "ambiguous-bottle",
    sheet: "fixtures/tuned/heart-night.txt",
    bottles: ["FUROSEMIDE 20 MG OR 40 MG"],
    expectKinds: ["DOSE_UNREADABLE"],
  },
  {
    id: "route-bag",
    sheet: "fixtures/tuned/heart-night.txt",
    bottles: ["FUROSEMIDE 40 MG apply to the skin"],
    expectKinds: ["ROUTE_MISMATCH"],
  },
  {
    id: "food-bag",
    sheet: "fixtures/tuned/heart-night.txt",
    bottles: ["METFORMIN 500 MG empty stomach"],
    expectKinds: ["FOOD_CONFLICT"],
  },
  {
    id: "capsule-bag",
    sheet: "fixtures/held-out/take-prefix.txt",
    bottles: ["LISINOPRIL 10 MG capsules"],
    expectKinds: ["FORM_MISMATCH"],
  },
  {
    id: "family-allergy-bag",
    sheet: "fixtures/held-out/penicillin-family.txt",
    bottles: ["AMOXICILLIN 500 MG", "PARACETAMOL 500 MG"],
    expectKinds: ["ALLERGY_CONFLICT", "MATCH"],
  },
];
