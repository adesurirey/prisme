/**
 * The story seam for the story screen (issues #199, #204): find one Story
 * in the Edition snapshot by its Story day and slug. The route, the cache
 * key, the share target and the data are one address — `storyAddress`
 * (@prisme/domain), the paths the static site publishes (ADR-0043,
 * ADR-0044).
 */

import type { Edition, Story } from '@prisme/domain';

/** Resolve one Story by its Story day and slug across the ranked lists — the same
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
