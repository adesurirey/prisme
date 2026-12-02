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
 * The hero's height (issue #212): the share of the screen's height the
 * card takes at least — the photo behind the text, the text on its
 * fade at the bottom. A floor, not a height: a long title at a large
 * Dynamic Type grows the card. Starts at 50 %; tuned on the simulator
 * against the « title, bar and Couvert par line visible at launch, the
 * second card peeking » bar, on iPhone SE and Pro Max.
 */
export const HERO_HEIGHT = 0.5;
