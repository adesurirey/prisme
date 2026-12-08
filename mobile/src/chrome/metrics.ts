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

import { Platform } from 'react-native';

/** The pills' square, and the sort switcher's height. */
export const PILL_SIZE = 44;

/** The side gutter the header content sits in. */
export const GUTTER = 20;

/** The gap between neighbouring pills. */
export const PILL_GAP = 10;

/** Android's icon button: Material's 48dp touch target. */
export const ICON_BUTTON_SIZE = 48;

/** Android's icon glyph: Material's 24dp icon. */
export const ICON_SIZE = 24;

const ANDROID = Platform.OS === 'android';

/** The header's button row: the 44pt glass pills on iOS, Material's
 *  48dp icon buttons on Android. */
export const HEADER_ROW_HEIGHT = ANDROID ? ICON_BUTTON_SIZE : PILL_SIZE;

/** The header's side padding. iOS: the gutter, the pill's edge on it.
 *  Android: a bare icon button's touch target spills past its glyph,
 *  so the edge pulls in by that spill — the glyph lines up with the
 *  gutter the content text sits on. */
export const HEADER_EDGE = ANDROID
  ? GUTTER - (ICON_BUTTON_SIZE - ICON_SIZE) / 2
  : GUTTER;

/** The gap between header buttons. Android's bare buttons already
 *  carry their spill as spacing. */
export const HEADER_BUTTON_GAP = ANDROID ? 0 : PILL_GAP;

/** Where « À la une » starts, below the top safe-area inset. Android:
 *  the 48dp buttons centered on the title line start right at the
 *  inset instead of reaching into the status bar. */
export const HEADER_TOP_PADDING = ANDROID ? 8 : 0;

/** Android's screen bar (back, share) ends this far below its
 *  buttons. */
const SCREEN_BAR_BOTTOM_PADDING = 8;

/** The title's line at default text size — what the pills center on
 *  until the real line is measured. */
export const TITLE_LINE_HEIGHT = 32;

/** The stamp's line at default text size. */
export const STAMP_LINE_HEIGHT = 16;

/** Gap between the title line and the stamp. */
export const STAMP_GAP = 2;

/** Android: room under the stamp, before the sort tabs — the stamp
 *  reads as the title's caption, not as a row of the tabs. */
export const TITLE_BLOCK_BOTTOM_PADDING = ANDROID ? 4 : 0;

/** The title block at default text size — title, gap, stamp (and
 *  Android's room under it). The floor of the measured block: a taller
 *  system text size grows it. */
export const TITLE_BLOCK_HEIGHT =
  TITLE_LINE_HEIGHT +
  STAMP_GAP +
  STAMP_LINE_HEIGHT +
  TITLE_BLOCK_BOTTOM_PADDING;

/** Breathing room between the header and the first content line. */
const CONTENT_TOP_GAP = 12;

/**
 * How far the iOS home header's frost keeps melting below the title
 * block — the ramp from full material under the text down to none.
 * Android has no melt: its top bar is solid with a straight edge.
 */
export const HOME_FROST_FADE = 24;

/**
 * What a photo-topped row (the hero, issue #212) adds under the content
 * gap to start below the melt: a photo's top edge inside it reads as a
 * blurred smear. Plain rows start inside the melt, which is fine for
 * text. iOS only: Android's solid bar has no melt, its photo meets
 * the bar.
 */
export const FROST_CLEARANCE = HOME_FROST_FADE - CONTENT_TOP_GAP;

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
  return insetTop + HEADER_TOP_PADDING + (titleLine - HEADER_ROW_HEIGHT) / 2;
}

/** Android's sort tabs under the home title: Material's 48dp tab row. */
export const SORT_TABS_HEIGHT = 48;

/** Bottom of Android's home bar at rest: the title block, then the
 *  sort tabs — the bar's edge is the tabs' divider. */
export function homeBarBottom(
  insetTop: number,
  blockHeight: number = TITLE_BLOCK_HEIGHT,
): number {
  return insetTop + HEADER_TOP_PADDING + blockHeight + SORT_TABS_HEIGHT;
}

/** Bottom of Android's home bar once the list has scrolled: the stamp
 *  is gone and the tabs ride right under the title line (Material's
 *  subtitle collapse). Follows the measured title line. */
export function collapsedHomeBarBottom(
  insetTop: number,
  titleLine: number = TITLE_LINE_HEIGHT,
): number {
  return insetTop + HEADER_TOP_PADDING + titleLine + SORT_TABS_HEIGHT;
}

/** Where the home lists start: below the header block plus the
 *  breathing gap (iOS), or right at the tabs' divider (Android) — the
 *  hero's photo meets the bar edge to edge, plain rows breathe in
 *  their own padding. */
export function homeContentTop(
  insetTop: number,
  blockHeight: number = TITLE_BLOCK_HEIGHT,
): number {
  return Platform.OS === 'android'
    ? homeBarBottom(insetTop, blockHeight)
    : contentTopClearance(insetTop, blockHeight);
}

/** Where a pushed screen's body starts (the story page): right at the
 *  solid bar's edge on Android — a photo meets it — and below the
 *  floating pills plus the breathing gap on iOS. */
export function screenContentTop(insetTop: number): number {
  return Platform.OS === 'android'
    ? screenBarBottom(insetTop)
    : contentTopClearance(insetTop);
}

/** The room above a pushed screen's title, inside its body (the web's
 *  pt-4): under a photo, and under Android's bar edge, which leaves a
 *  plain title no room of its own. iOS's plain title already clears
 *  the pills with the content gap. */
export function screenTitleGap(hero: boolean): number {
  return hero || Platform.OS === 'android' ? 16 : 0;
}

/** Where a pushed screen's plain title sits (no photo above it): a
 *  Story's, and the static pages' — their WebView pads the page to it. */
export function screenTitleTop(insetTop: number): number {
  return screenContentTop(insetTop) + screenTitleGap(false);
}

/** How a scroll view keeps its content clear of the fixed header.
 *  iOS draws the pull spinner above the content's origin, so padding
 *  would leave it behind the header: the clearance is an inset instead,
 *  and the view rests at `-top` (not 0). Android keeps plain padding
 *  (its spinner takes `progressViewOffset`). */
export function headerClearance(top: number): {
  /** Spread onto the ScrollView / FlatList. */
  scrollProps: {
    contentInset?: { top: number };
    contentOffset?: { x: number; y: number };
  };
  /** The container's `paddingTop`. */
  paddingTop: number;
  /** The scroll offset at which the content rests at its top. */
  restOffset: number;
} {
  return Platform.OS === 'android'
    ? { scrollProps: {}, paddingTop: top, restOffset: 0 }
    : {
        scrollProps: {
          contentInset: { top },
          contentOffset: { x: 0, y: -top },
        },
        paddingTop: 0,
        restOffset: -top,
      };
}

/** Where the home lists end: above the floating switcher (iOS);
 *  Android's sorts are tabs up top, so only the breathing gap. */
export function homeContentBottom(insetBottom: number): number {
  return Platform.OS === 'android'
    ? insetBottom + SWITCHER_GAP
    : contentBottomClearance(insetBottom);
}

/** Bottom of Android's screen bar (back, share): its buttons plus a
 *  little room — the bar has no title block to clear. */
export function screenBarBottom(insetTop: number): number {
  return pillsRowTop(insetTop) + HEADER_ROW_HEIGHT + SCREEN_BAR_BOTTOM_PADDING;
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
