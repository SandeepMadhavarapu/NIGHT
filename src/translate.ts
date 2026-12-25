import type { NightCardItem } from "./types.ts";

export type CardLanguage = "en" | "es" | "hi" | "pa";

const HEADINGS: Record<CardLanguage, Record<string, string>> = {
  en: {},
  es: {
    Allergy: "Alergia",
    Allergies: "Alergias",
    Stop: "Suspender",
    "Call if": "Llame si",
    "Follow-up": "Seguimiento",
    "Missed dose": "Dosis olvidada",
    Questions: "Preguntas",
    "Check this line": "Revise esta linea",
    "Card not built": "Tarjeta no creada",
  },
  hi: {
    Allergy: "एलर्जी",
    Allergies: "एलर्जी",
    Stop: "बंद करें",
    "Call if": "इन स्थितियों में कॉल करें",
    "Follow-up": "फॉलो-अप",
    "Missed dose": "छूटी खुराक",
    Questions: "प्रश्न",
    "Check this line": "इस पंक्ति की जाँच करें",
    "Card not built": "कार्ड नहीं बना",
  },
  pa: {
    Allergy: "ਐਲਰਜੀ",
    Allergies: "ਐਲਰਜੀਆਂ",
    Stop: "ਬੰਦ ਕਰੋ",
    "Call if": "ਇਹਨਾਂ ਹਾਲਤਾਂ ਵਿੱਚ ਕਾਲ ਕਰੋ",
    "Follow-up": "ਫਾਲੋ-ਅੱਪ",
    "Missed dose": "ਛੁੱਟੀ ਖੁਰਾਕ",
    Questions: "ਸਵਾਲ",
    "Check this line": "ਇਸ ਲਾਈਨ ਦੀ ਜਾਂਚ ਕਰੋ",
    "Card not built": "ਕਾਰਡ ਨਹੀਂ ਬਣਿਆ",
  },
};

const SILENT: Record<CardLanguage, Record<string, string>> = {
  en: {},
  es: {
    "The sheet does not list allergies.": "La hoja no indica alergias.",
    "The sheet does not list warning signs.": "La hoja no indica senales de alarma.",
    "The sheet does not name a follow-up visit.": "La hoja no nombra una cita de seguimiento.",
    "The sheet does not say what to do if a dose is missed.": "La hoja no dice que hacer si se olvida una dosis.",
  },
  hi: {
    "The sheet does not list allergies.": "शीट पर एलर्जी नहीं लिखी है।",
    "The sheet does not list warning signs.": "शीट पर चेतावनी के संकेत नहीं लिखे हैं।",
    "The sheet does not name a follow-up visit.": "शीट पर फॉलो-अप विज़िट नहीं लिखी है।",
    "The sheet does not say what to do if a dose is missed.": "शीट नहीं बताती कि खुराक छूटने पर क्या करें।",
  },
  pa: {
    "The sheet does not list allergies.": "ਸ਼ੀਟ ਉੱਤੇ ਐਲਰਜੀ ਨਹੀਂ ਲਿਖੀ।",
    "The sheet does not list warning signs.": "ਸ਼ੀਟ ਉੱਤੇ ਚੇਤਾਵਨੀ ਦੇ ਸੰਕੇਤ ਨਹੀਂ ਲਿਖੇ।",
    "The sheet does not name a follow-up visit.": "ਸ਼ੀਟ ਉੱਤੇ ਫਾਲੋ-ਅੱਪ ਮੁਲਾਕਾਤ ਨਹੀਂ ਲਿਖੀ।",
    "The sheet does not say what to do if a dose is missed.": "ਸ਼ੀਟ ਨਹੀਂ ਦੱਸਦੀ ਕਿ ਖੁਰਾਕ ਛੁੱਟਣ ਤੇ ਕੀ ਕਰਨਾ ਹੈ।",
  },
};

export function translateCard(card: NightCardItem[], language: CardLanguage): {
  language: CardLanguage;
  discarded: boolean;
  items: NightCardItem[];
} {
  if (language === "en") return { language, discarded: false, items: card };
  const items = card.map((item) => ({
    ...item,
    heading: HEADINGS[language][item.heading] ?? item.heading,
    body: item.citation ? item.body : SILENT[language][item.body] ?? item.body,
  }));
  if (!numbersLocked(card, items)) {
    return { language: "en", discarded: true, items: card };
  }
  return { language, discarded: false, items };
}

export function numbersLocked(source: NightCardItem[], translated: NightCardItem[]): boolean {
  return source.every((item, index) => numbersOf(item).join("|") === numbersOf(translated[index] ?? item).join("|"));
}

function numbersOf(item: NightCardItem): string[] {
  return `${item.heading} ${item.body} ${item.doseLabel ?? ""}`.match(/\d+(?:\.\d+)?/g) ?? [];
}
