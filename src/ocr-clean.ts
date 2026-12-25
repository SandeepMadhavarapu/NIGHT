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
        .replace(/\b(\d+(?:\.\d+)?)\s*rng\b/gi, "$1 mg")
        .replace(/\b(\d+(?:\.\d+)?)\s*mq\b/gi, "$1 mg")
        .replace(/\b0,(\d+)\b/g, "0.$1")
        .replace(/(^|[^\d.])\.(\d+)\b/g, "$10.$2")
        .trimEnd(),
    )
    .join("\n")
    .trim();
}
