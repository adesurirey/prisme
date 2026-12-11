import { pickStoryImage } from './cover.ts';
import {
  blindspots,
  type CoverageGroup,
  coverageCounts,
  reportingOutletIds,
} from './coverage.ts';
import { exposureShares } from './exposure.ts';
import type { Article, Outlet, Story } from './index.ts';
import { foundingInstant } from './instants.ts';

/**
 * A Story at a glance: everything its cards, heroes and page header show
 * about it, derived in one place from its Articles and the Outlet config.
 * Its Coverage and Exposition, distinct reporting Outlets, Blindspots,
 * cover image and founding instant. The web and the app only lay it out;
 * the rules behind each figure stay in their own modules (coverage.ts,
 * exposure.ts, cover.ts, instants.ts).
 */
export interface StoryOverview {
  /** Coverage: distinct reporting Outlets per Coverage group. */
  counts: Record<CoverageGroup, number>;
  /** Exposition: Reach-weighted shares per Coverage group (ADR-0016). */
  shares: Record<CoverageGroup, number>;
  /** Distinct reporting Outlets: the « N médias » of the meta line. */
  reporting: number;
  /** Coverage groups absent while both others report the Story. */
  blindspots: CoverageGroup[];
  /** The Article supplying the Story's image, if any (cover.ts). */
  cover: Article | undefined;
  /** The cover Article's Outlet, when it is in the config. */
  coverOutlet: Outlet | undefined;
  /** Founding instant (ADR-0026), the clock of the Story's age;
   *  undefined without a dated Article. */
  founded: number | undefined;
}

export function storyOverview(
  story: Story,
  outletById: Map<string, Outlet>,
): StoryOverview {
  const counts = coverageCounts(story.articles, outletById);
  const cover = pickStoryImage(story);
  return {
    counts,
    shares: exposureShares(story.articles, outletById),
    reporting: reportingOutletIds(story.articles).size,
    blindspots: blindspots(counts),
    cover,
    coverOutlet: cover && outletById.get(cover.outletId),
    founded: foundingInstant(story),
  };
}
