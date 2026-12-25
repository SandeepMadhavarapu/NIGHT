import { isAcetaminophen, isNsaid } from "./ingredients.ts";
import type { Plan } from "./types.ts";

export type PharmacistQuestion = {
  id: string;
  heading: string;
  body: string;
  quotes: string[];
};

export function pharmacistQuestions(plan: Plan, bottleTexts: string[] = []): PharmacistQuestion[] {
  const questions: PharmacistQuestion[] = [];
  const acetaminophenLines = [
    ...plan.medicines.filter((item) => isAcetaminophen(item.name)).map((item) => item.source.text),
    ...bottleTexts.filter((text) => isAcetaminophen(text)),
  ];
  if (unique(acetaminophenLines).length > 1) {
    questions.push({
      id: "two-acetaminophen",
      heading: "Ask the pharmacist",
      body: "Two acetaminophen or paracetamol products are named. The sheet doses were not added together. No daily maximum was invented.",
      quotes: unique(acetaminophenLines),
    });
  }

  const nsaidLines = [
    ...plan.medicines.filter((item) => isNsaid(item.name)).map((item) => item.source.text),
    ...bottleTexts.filter((text) => isNsaid(text)),
  ];
  if (unique(nsaidLines).length > 1) {
    questions.push({
      id: "two-nsaids",
      heading: "Ask the pharmacist",
      body: "Two NSAID products are named. The sheet lines are quoted. No replacement medicine was chosen.",
      quotes: unique(nsaidLines),
    });
  }

  for (const medicine of plan.medicines) {
    if (/\b(as needed|prn)\b/i.test(medicine.source.text) && !/\b(every|q\d|hours?|hrs?|max|maximum|no more than)\b/i.test(medicine.source.text)) {
      questions.push({
        id: `prn-${medicine.source.lineNumber}`,
        heading: "Ask the pharmacist",
        body: "This as-needed line has no limit on the sheet. No maximum dose was invented.",
        quotes: [medicine.source.text],
      });
    }
  }

  return questions;
}

function unique(values: string[]): string[] {
  return [...new Set(values.map((item) => item.trim()).filter(Boolean))];
}
