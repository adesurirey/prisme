import type { Story } from './index.ts';

/**
 * Where a Story is published — the contract between the web build and the
 * app (ADR-0043: the static site is the app's API). A Story's own Story day
 * and slug, both fixed at creation (ADR-0005, ADR-0027), address it for
 * life: never the day a reader is browsing, so a backfill Story shown today
 * still lives under its founding day.
 *
 * The web publishes the page, its data and its Share card at these paths
 * (Astro routes `[date]/[slug].astro`, `[date]/[slug].json.ts` and
 * `[date]/[slug].png.ts`, one path set — ADR-0044, ADR-0046); the app
 * opens, fetches and caches a Story by the same address. Paths are
 * site-relative: callers prepend their base.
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
  /** `/<storyDay>/<slug>.png` — the Story's Share card, the image its
   *  page declares to link previews and search (ADR-0046). */
  card: `/${string}/${string}.png`;
}

/** The address of a Story — its page, its data, its card and its key. */
export function storyAddress(
  story: Pick<Story, 'storyDay' | 'slug'>,
): StoryAddress {
  const key = `${story.storyDay}/${story.slug}` as const;
  return {
    key,
    page: `/${key}/`,
    data: `/${key}.json`,
    card: `/${key}.png`,
  };
}
