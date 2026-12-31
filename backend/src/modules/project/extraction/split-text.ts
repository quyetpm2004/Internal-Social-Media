export const MAX_CHUNK_LENGTH = 4000;

const BREAK_PATTERNS = [/\n\s*\n/g, /\n/g, /[.!?;]\s/g, /\s/g];

export function splitInHalf(text: string): string[] {
  const middle = text.length / 2;
  let cut = Math.floor(middle);

  for (const pattern of BREAK_PATTERNS) {
    const candidates = [...text.matchAll(pattern)]
      .map((match) => match.index + match[0].length)
      .filter((index) => Math.abs(index - middle) <= text.length / 4);
    if (candidates.length > 0) {
      cut = candidates.reduce((best, index) =>
        Math.abs(index - middle) < Math.abs(best - middle) ? index : best,
      );
      break;
    }
  }
  return [text.slice(0, cut).trim(), text.slice(cut).trim()].filter(Boolean);
}

export function splitText(text: string, maxLength = MAX_CHUNK_LENGTH): string[] {
  if (text.length <= maxLength) return [text];
  return splitInHalf(text).flatMap((part) => splitText(part, maxLength));
}
