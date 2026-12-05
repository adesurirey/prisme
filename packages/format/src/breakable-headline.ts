/**
 * Some feeds (France 24) join every word of the headline with no-break
 * spaces, turning it into one unbreakable word: the min-w-0 flex column
 * shrinks but the text paints over the row's image. Break the word-joining
 * NBSPs (flanked by letters or digits) into normal spaces; keep the French
 * typographic ones next to punctuation (« », :…) — those never merge words.
 */
export function breakableHeadline(headline: string): string {
  return headline.replace(/(?<=[\p{L}\p{N}])\u00A0(?=[\p{L}\p{N}])/gu, ' ');
}
