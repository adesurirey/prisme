/**
 * The coverage bar's two readings (issue #211, ported from the web's
 * CoverageMeta): one bar, two scales — Couverture (distinct Outlets per
 * group) or Exposition (Reach-weighted shares, issue #88). The app's
 * mode picks which one drives the segment widths.
 *
 * Both scales come out normalised to fractions summing to 1, so the
 * mode flip's width animation interpolates between two proportions —
 * the web animates raw flex-grow values (counts vs shares), whose
 * in-between ratios drift; the endpoints are identical.
 */

import { type CoverageGroup, coverageOrder } from '@prisme/domain';

import type { ReadingMode } from '@/mode/mode';

export interface CoverageReading {
  /** False when no reporting Outlet is known — the « 0 média » state. */
  covered: boolean;
  /** The bar's segments in coverageOrder — only groups with Coverage,
   *  so both readings draw the same segments. */
  segments: Array<{ group: CoverageGroup; weight: number }>;
}

export function coverageReading(
  counts: Record<CoverageGroup, number>,
  shares: Record<CoverageGroup, number>,
  mode: ReadingMode,
): CoverageReading {
  // Covered is the counts' call in both modes, as on the web.
  const covered = coverageOrder.some((group) => counts[group] > 0);
  const scale = mode === 'coverage' ? counts : shares;
  const total = coverageOrder.reduce((sum, group) => sum + scale[group], 0);
  const weight = (group: CoverageGroup) =>
    total > 0 ? scale[group] / total : 0;
  return {
    covered,
    segments: coverageOrder
      .filter((group) => counts[group] > 0)
      .map((group) => ({ group, weight: weight(group) })),
  };
}

/**
 * The leading segment of a reading and its rounded share — the
 * « 46 % droite » of the meta line's full variant. Ties go to the first
 * group in coverageOrder (gauche before droite, matching the bar's
 * segment order), as on the web. Null when nothing is covered.
 */
export function dominantSegment(
  reading: CoverageReading,
): { group: CoverageGroup; percent: number } | null {
  if (!reading.covered) return null;
  const [first, ...rest] = reading.segments;
  if (first == null) return null;
  const best = rest.reduce(
    (leader, segment) => (segment.weight > leader.weight ? segment : leader),
    first,
  );
  return { group: best.group, percent: Math.round(best.weight * 100) };
}
