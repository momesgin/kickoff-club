/**
 * Up to two initials from a display name: the first letter of the first two words ("Mo Mesgin"
 * → "MM"), or the first two letters of a single word ("Mo" → "MO"). Letters are counted as the
 * reader sees them (grapheme clusters), so accents and emoji stay whole.
 */
export function initials(name: string, locale?: string): string {
  const words = name.trim().split(/\s+/u).filter(Boolean);
  const graphemes = (text: string) =>
    Array.from(
      new Intl.Segmenter(locale, { granularity: 'grapheme' }).segment(text),
      (s) => s.segment,
    );

  const [first, second] = words;
  if (first === undefined) return '?';
  const picked =
    second === undefined
      ? graphemes(first).slice(0, 2)
      : [graphemes(first)[0] ?? '', graphemes(second)[0] ?? ''];
  return picked.join('').toLocaleUpperCase(locale);
}
