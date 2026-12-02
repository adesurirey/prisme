const NNBSP = '\u202F';
const NBSP = '\u00A0';
const SPACES = '[ \\u00A0\\u202F]';

/**
 * French typography for a Story title: no-break spaces so a mark never
 * wraps away from the word it belongs to. Idempotent.
 *
 * - narrow no-break space before `;` `?` `!` (first mark of a cluster only)
 * - no-break space before `:` and inside `« »`
 * - narrow no-break space inside digit groups (`70 000`) and before `%`
 *
 * Punctuation only counts when it ends a word (followed by whitespace or the
 * end), so `20:45` and URLs are left alone.
 */
export function frenchTypography(title: string): string {
  return title
    .replace(new RegExp(`«${SPACES}*`, 'gu'), `«${NBSP}`)
    .replace(new RegExp(`${SPACES}*»`, 'gu'), `${NBSP}»`)
    .replace(
      new RegExp(`(\\S)${SPACES}*([;?!])([;?!]*)(?=\\s|$)`, 'gu'),
      `$1${NNBSP}$2$3`,
    )
    .replace(new RegExp(`(\\S)${SPACES}*:(?=\\s|$)`, 'gu'), `$1${NBSP}:`)
    .replace(
      new RegExp(`(?<!\\d)(\\d{1,3})${SPACES}(?=\\d{3}(?!\\d))`, 'gu'),
      `$1${NNBSP}`,
    )
    .replace(
      new RegExp(`(\\d)${SPACES}?%(?![\\p{L}\\p{N}])`, 'gu'),
      `$1${NNBSP}%`,
    );
}
