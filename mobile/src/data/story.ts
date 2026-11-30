/**
 * The story seam for the story screen (issues #199, #204): find one Story
 * in the Edition snapshot and build its public page URL. The route, the
 * lookup key and the share target are one address — the path the static
 * site publishes (`/<storyDay>/<slug>/`, ADR-0017: an Article may only
 * join a Story of its own day, so the pair is stable).
 */

import type { Edition, Story } from '@prisme/domain';

import { ARTIFACT_BASE_URL } from './edition-client';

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
export function storyWebUrl(story: Pick<Story, 'storyDay' | 'slug'>): string {
  return `${ARTIFACT_BASE_URL}/${story.storyDay}/${story.slug}/`;
}
