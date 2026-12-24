export function repairOcrText(text: string): string {
  return text
    .replace(/\u00a0/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .split("\n")
    .map((line) =>
      line
        .replace(/[ \t]+/g, " ")
        .replace(/\b(\d+(?:\.\d+)?)\s*m g\b/gi, "$1 mg")
        .replace(/\b(\d+(?:\.\d+)?)\s*mc g\b/gi, "$1 mcg")
        .trimEnd(),
    )
    .join("\n")
    .trim();
}
