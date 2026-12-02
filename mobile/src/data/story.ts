/**
 * The story seam for the story screen (issues #199, #204): find one Story
 * in the Edition snapshot and build its public page URL. The route, the
 * lookup key and the share target are one address — the path the static
 * site publishes (`/<storyDay>/<slug>/`, ADR-0017: an Article may only
 * join a Story of its own day, so the pair is stable). Its `.json`
 * sibling is the Story's data (issue #208, ADR-0044).
 */

import type { Edition, Story } from '@prisme/domain';

import { ARTIFACT_BASE_URL } from './site';

/** Resolve one Story by its web path across the ranked lists — the same
 *  Story rides Top, Brûlant and Nouveau; any hit is the same object. */
export function findStory(
  storyDay: string,
  slug: string,
  edition: Edition,
): Story | null {
  for (const story of [
    ...edition.stories,
    ...edition.feedStories,
    ...edition.latestStories,
  ]) {
    if (story.storyDay === storyDay && story.slug === slug) return story;
  }
  return null;
}

/** The story's public page on the static site — what the share sheet
 *  offers (issue #199) and what « Lire sur leprisme.info » opens (issue
 *  #204), trailing slash like the sitemap's own URLs. */
export function storyWebUrl(
  story: Pick<Story, 'storyDay' | 'slug'>,
  baseUrl: string = ARTIFACT_BASE_URL,
): string {
  return `${baseUrl}/${story.storyDay}/${story.slug}/`;
}

/** The Story's data on the static site (issue #208, ADR-0044): the page's
 *  address minus the trailing slash, plus `.json` — one address for the
 *  route, the share target and the data. */
export function storyDataUrl(
  story: Pick<Story, 'storyDay' | 'slug'>,
  baseUrl: string = ARTIFACT_BASE_URL,
): string {
  return `${storyWebUrl(story, baseUrl).slice(0, -1)}.json`;
}
