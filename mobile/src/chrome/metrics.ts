/**
 * The chrome's geometry (issue #203) — one measured system the home,
 * the screen headers, the static pages and the burger tile all derive
 * from, so nothing copies the arithmetic.
 *
 * The header is a title line with the pills centered on it. Android
 * doesn't deliver touches to the part of a child that overflows its
 * parent, so the pills' row is exactly as tall as the pills and is
 * positioned (`pillsRowTop`) so the pills keep their center on the
 * title line.
 */

/** The pills' square, and the sort switcher's height. */
export const PILL_SIZE = 44;

/** The side gutter the header content sits in. */
export const GUTTER = 20;

/** The gap between neighbouring pills. */
export const PILL_GAP = 10;

/** Where « À la une » starts, below the top safe-area inset. */
export const HEADER_TOP_PADDING = 6;

/** The title's line at default text size — what the pills center on
 *  until the real line is measured. */
export const TITLE_LINE_HEIGHT = 36;

/** The stamp's line at default text size. */
export const STAMP_LINE_HEIGHT = 18;

/** Gap between the title line and the stamp. */
export const STAMP_GAP = 2;

/** The title block at default text size — title, gap, stamp. The
 *  floor of the measured block: a taller system text size grows it. */
export const TITLE_BLOCK_HEIGHT =
  TITLE_LINE_HEIGHT + STAMP_GAP + STAMP_LINE_HEIGHT;

/** Breathing room between the header and the first content line. */
const CONTENT_TOP_GAP = 12;

/** The switcher floats this far above the bottom safe area. */
export const SWITCHER_BOTTOM_OFFSET = 12;

/** Breathing room between the last row and the switcher. */
const SWITCHER_GAP = 16;

/**
 * Text in the pills and the sort switcher grows with the system text
 * size up to this multiplier, then stops: their boxes are fixed (44pt
 * pills, a 44pt switcher on a fixed-width track), so past it the labels
 * would clip. At 1.2 the Android switcher's three segments still fit
 * a 360dp screen. The title block, which has room to grow, is not
 * capped this way — it is measured instead.
 */
export const CHROME_MAX_FONT_SCALE = 1.2;

/** The title shares its row with the pills: past this it would run
 *  under them. */
export const TITLE_MAX_FONT_SCALE = 1.5;

/** Top of the pills' row: its center sits on the title line's. */
export function pillsRowTop(
  insetTop: number,
  titleLine: number = TITLE_LINE_HEIGHT,
): number {
  return insetTop + HEADER_TOP_PADDING + (titleLine - PILL_SIZE) / 2;
}

/** Where content starts: below the title block (measured, at large
 *  text sizes) plus the breathing gap. */
export function contentTopClearance(
  insetTop: number,
  blockHeight: number = TITLE_BLOCK_HEIGHT,
): number {
  return insetTop + HEADER_TOP_PADDING + blockHeight + CONTENT_TOP_GAP;
}

/** Where content ends above the floating sort switcher. */
export function contentBottomClearance(insetBottom: number): number {
  return insetBottom + SWITCHER_BOTTOM_OFFSET + PILL_SIZE + SWITCHER_GAP;
}
