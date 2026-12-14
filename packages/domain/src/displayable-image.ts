import { frenchTypography } from './french-typography.ts';
import type { Article, Outlet } from './index.ts';

/**
 * An Outlet photo Prisme may show, and what must go with it: the exact
 * feed URL, hotlinked from the Outlet's server — never copied or stored
 * (ADR-0003) — the Photo credit line, and the Article the photo comes
 * from.
 */
export interface DisplayableImage {
  /** The feed image URL, exactly as the feed gives it. */
  url: string;
  /**
   * The Photo credit line shown with the photo: « Photo : <credit>, via
   * <Outlet> », or « Photo : <Outlet> » when the feed names no author.
   */
  credit: string;
  /** The URL of the Article the photo comes from. */
  articleUrl: string;
}

/**
 * The one image rule: what image, if any, an Article may display. Every
 * web and app surface reads Outlet photos through it (or through
 * storyOverview, whose cover only considers what it allows); none reads
 * an Article's raw image URL.
 *
 * Nothing is displayable when the Article has no image, or when its
 * Outlet is not in the config — an Outlet excluded since, whose Articles
 * live on in old Stories: no Outlet, no credit, no image.
 */
export function displayableImage(
  article: Article,
  outlet: Outlet | undefined,
): DisplayableImage | undefined {
  if (!article.imageUrl || outlet == null) return undefined;
  return {
    url: article.imageUrl,
    credit: creditLine(article.photoCredit, outlet),
    articleUrl: article.url,
  };
}

/**
 * The Photo credit line, French-typeset. The feed's credit comes verbatim
 * (no case change) with the Outlet it came through: « Photo : <credit>,
 * via <Outlet> ». The Outlet is the whole credit when the feed names no
 * author, and « , via <Outlet> » is dropped when the credit already names
 * it (« POUR « LE MONDE » »). A leading « Photo » the feed puts in its
 * own credit (Courrier international: « Photo Jorge Silva/REUTERS ») is
 * dropped: the line already says « Photo : ».
 */
const LEADING_PHOTO = /^photos?(?:\s*:\s*|\s+)(?=\S)/i;

function creditLine(photoCredit: string | undefined, outlet: Outlet): string {
  const credit = photoCredit?.trim().replace(LEADING_PHOTO, '');
  if (!credit) return frenchTypography(`Photo : ${outlet.name}`);
  const line = namesOutlet(credit, outlet)
    ? `Photo : ${credit}`
    : `Photo : ${credit}, via ${outlet.name}`;
  return frenchTypography(line);
}

/** Case-insensitive, blind to curly apostrophes and spacing. */
function namesOutlet(credit: string, outlet: Outlet): boolean {
  return comparable(credit).includes(comparable(outlet.name));
}

function comparable(value: string): string {
  return value.toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ');
}
