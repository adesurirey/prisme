/**
 * The three sorts of « À la une » (issue #195, ADR-0028): the
 * artifact ships each pool precomputed — the app maps, never re-derives
 * (the Edition is a render contract, ADR-0043). Order Tout | Brûlant |
 * Top, as ADR-0028: Tout (pure chronology), Brûlant (chronology weighted
 * by Coverage on two decay clocks), Top (pure Coverage). Brûlant stays
 * the default (ADR-0028).
 */

import type { Edition, Story } from '@prisme/domain';

export interface Sort {
  key: 'brulant' | 'nouveau' | 'top';
  label: string;
}

/** The shipped sorts, Tout | Brûlant | Top (ADR-0028). */
export const SORTS: readonly Sort[] = [
  { key: 'nouveau', label: 'Tout' },
  { key: 'brulant', label: 'Brûlant' },
  { key: 'top', label: 'Top' },
] as const;

/** The default sort — Brûlant, the home reading (ADR-0028); index 1. */
export const DEFAULT_SORT_INDEX = 1;

/** One ordered list per sort, straight from the artifact's pools. */
export function sortLists(edition: Edition): Record<Sort['key'], Story[]> {
  return {
    brulant: edition.feedStories,
    nouveau: edition.latestStories,
    top: edition.stories,
  };
}
