import type { Story } from './index.ts';

/**
 * Where a Story is published — the contract between the web build and the
 * app (ADR-0043: the static site is the app's API). A Story's own Story day
 * and slug, both fixed at creation (ADR-0005, ADR-0017), address it for
 * life: never the day a reader is browsing, so a backfill Story shown today
 * still lives under its founding day.
 *
 * The web publishes the page and its data at these paths (Astro routes
 * `[date]/[slug].astro` and `[date]/[slug].json.ts`, one path set —
 * ADR-0044); the app opens, fetches and caches a Story by the same
 * address. Paths are site-relative: callers prepend their base.
 */
export interface StoryAddress {
  /** `<storyDay>/<slug>` — the bare address: the app's cache key. */
  key: `${string}/${string}`;
  /** `/<storyDay>/<slug>/` — the Story page, trailing slash like the
   *  sitemap's URLs; also the app's route. */
  page: `/${string}/${string}/`;
  /** `/<storyDay>/<slug>.json` — the Story file, the page's sibling
   *  (ADR-0044). */
  data: `/${string}/${string}.json`;
}

/** The address of a Story — its page, its data and its key. */
export function storyAddress(
  story: Pick<Story, 'storyDay' | 'slug'>,
): StoryAddress {
  const key = `${story.storyDay}/${story.slug}` as const;
  return { key, page: `/${key}/`, data: `/${key}.json` };
}
