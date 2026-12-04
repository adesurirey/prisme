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
 * The hero's photo band (the web's aspect-video), a fixed ratio so a swipe
 * between sorts never shifts it.
 */
export const HERO_PHOTO_RATIO = 16 / 9;

/** The list thumbnails' corner radius: the web's rounded-xl. */
export const THUMBNAIL_RADIUS = 12;
