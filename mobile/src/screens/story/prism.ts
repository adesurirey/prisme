/**
 * The Résumés' rules (issue #222), ported 1:1 from the web's
 * PrismTabs: which tab opens first, what a group's panel says. Pure,
 * so the rules are tested without the native control.
 */

import {
  type CoverageGroup,
  coverageOrder,
  type StorySummaries,
} from '@prisme/domain';

/** The group's stored bullets — empty or missing reads as none. */
export function summaryBullets(
  summaries: StorySummaries | undefined,
  group: CoverageGroup,
): string[] | undefined {
  const stored = summaries?.[group];
  return stored != null && stored.length > 0 ? stored : undefined;
}

/**
 * Default tab: Centre when it has a summary, else the first group that
 * covers the Story, else Gauche.
 */
export function defaultGroup(
  counts: Record<CoverageGroup, number>,
  summaries: StorySummaries | undefined,
): CoverageGroup {
  if (summaryBullets(summaries, 'centre') != null) return 'centre';
  return coverageOrder.find((group) => counts[group] > 0) ?? 'gauche';
}

/** « Non couvert par … » — the group's French article. */
export const NOT_COVERED: Record<CoverageGroup, string> = {
  gauche: 'Non couvert par la gauche',
  centre: 'Non couvert par le centre',
  droite: 'Non couvert par la droite',
};

/** The segmented control's and the Comparaison button's shared height. */
export const CONTROL_HEIGHT = 36;

/** The web's `sm:` breakpoint: from here the control and the Comparaison
 *  button share a row instead of stacking. */
export const WIDE_BREAKPOINT = 640;

export function isWideLayout(width: number): boolean {
  return width >= WIDE_BREAKPOINT;
}
