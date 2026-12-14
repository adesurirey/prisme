/** The site root every artifact URL hangs off (ADR-0043). */
export const ARTIFACT_BASE_URL = 'https://leprisme.info';

/**
 * The one image source for every Outlet photo (issue #240): the exact
 * feed URL, no proxy, plus the Referer a browser sends for the site's
 * own images (its origin) — so an Outlet's hotlink rules treat the app
 * like leprisme.info.
 */
export function imageSource(uri: string) {
  return { uri, headers: { Referer: `${ARTIFACT_BASE_URL}/` } };
}
