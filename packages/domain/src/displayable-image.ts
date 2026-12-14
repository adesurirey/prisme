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
  /** The Photo credit line shown with the photo: « Photo : <Outlet> ». */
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
    credit: `Photo : ${outlet.name}`,
    articleUrl: article.url,
  };
}
