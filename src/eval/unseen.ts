export type UnseenCase = {
  id: string;
  file: string;
  note: string;
};

export const unseenCases: UnseenCase[] = [
  { id: "going-home-meds", file: "fixtures/unseen/going-home-meds.txt", note: "Unusual medicine heading" },
  { id: "percent-cream", file: "fixtures/unseen/percent-cream.txt", note: "Percent strength written on the sheet" },
  { id: "puff-only", file: "fixtures/unseen/puff-only.txt", note: "Puff count with no milligram strength" },
  { id: "ocr-misspell", file: "fixtures/unseen/ocr-misspell.txt", note: "OCR-like misspelling of the name and unit" },
  { id: "half-tablet", file: "fixtures/unseen/half-tablet.txt", note: "Half tablet plus a strength" },
  { id: "hindi-mix", file: "fixtures/unseen/hindi-mix.txt", note: "Hindi heading with an English medicine line" },
  { id: "q6h-line", file: "fixtures/unseen/q6h-line.txt", note: "Latin schedule and as-needed wording" },
  { id: "as-directed", file: "fixtures/unseen/as-directed.txt", note: "One line with no dose" },
];
