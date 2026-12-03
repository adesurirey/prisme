/**
 * The cards' shared measures (issue #211).
 */

/**
 * Dynamic Type cap for the meta line, the Blindspot pills and the photo
 * credit: they grow with the system text size up to 1.3×, then stop —
 * the title above them scales uncapped and carries the reading.
 */
export const META_MAX_FONT_SCALE = 1.3;

/**
 * The hero's height (issue #212): the same card on every sort, so a swipe
 * between them never shifts it — a share of the screen's height, never
 * under HERO_MIN_HEIGHT. Sized so a title of up to four lines fits with
 * some photo above it; a longer one, or a large Dynamic Type, grows the
 * card rather than truncate — the one case the height is not fixed.
 * Tuned on the simulator against the « title, bar and Couvert par line
 * visible at launch, the second card peeking » bar, on iPhone SE and
 * Pro Max.
 */
export const HERO_HEIGHT = 0.4;
export const HERO_MIN_HEIGHT = 300;

/**
 * The photo that always shows above the Section, however long the
 * title: the web's pt-36 band, much shorter. Without it a long title's
 * card would be all text, the photo covered end to end.
 */
export const HERO_MIN_PHOTO = 48;

/** The list thumbnails' corner radius: the web's rounded-xl. */
export const THUMBNAIL_RADIUS = 12;
