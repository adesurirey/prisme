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
 * The hero's image band (issue #212): the share of the screen's height
 * above the Section — the photo's visible stretch before the text
 * starts on its fade. Starts at 40 %; tuned on the simulator against
 * the « title, bar and Couvert par line visible at launch, the second
 * card peeking » bar, on iPhone SE and Pro Max.
 */
export const HERO_IMAGE_BAND = 0.4;
