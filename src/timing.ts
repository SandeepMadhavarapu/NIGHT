const TIMING_PATTERNS = [
  /\bonce daily in the morning\b/i,
  /\bonce daily at night\b/i,
  /\bonce daily\b/i,
  /\btwice daily with meals\b/i,
  /\btwice daily\b/i,
  /\bfour times daily\b/i,
  /\bthree times daily\b/i,
  /\bevery \d+ hours\b/i,
  /\bat bedtime\b/i,
  /\bas needed\b/i,
  /\bin the morning\b/i,
  /\bin the evening\b/i,
  /\bunder the skin at bedtime\b/i,
  /\binhaled once daily\b/i,
  /\binhaled as needed\b/i,
  /\bonce a day\b/i,
  /\bonce weekly\b/i,
  /\bbid\b/i,
  /\btid\b/i,
  /\bqid\b/i,
  /\bqhs\b/i,
  /\bprn\b/i,
  /\bod\b/i,
];

export function quotedTiming(sourceLine: string): string | null {
  for (const pattern of TIMING_PATTERNS) {
    const match = sourceLine.match(pattern);
    if (match) return match[0];
  }
  return null;
}
