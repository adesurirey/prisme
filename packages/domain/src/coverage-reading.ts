import { type CoverageGroup, coverageOrder } from './coverage.ts';
import { LEANING_LABELS } from './index.ts';

/**
 * The coverage bar's two readings (ADR-0016): one bar, two scales —
 * Couverture (distinct Outlets per Coverage group, the default) or
 * Exposition (Reach-weighted shares, exposure.ts). The reader's mode
 * picks which one drives the segment widths and the meta line's
 * « 46 % droite »; the web and the app only draw what this says.
 *
 * Both scales come out normalised to fractions summing to 1, so a
 * mode flip interpolates between two proportions.
 */

/** How every coverage bar reads: Couverture or Exposition. */
export type ReadingMode = 'coverage' | 'exposure';

export interface CoverageSegment {
  group: CoverageGroup;
  /** The segment's fraction of the bar, in [0, 1]. */
  weight: number;
  /** The weight as a rounded percentage: the segment's legend. */
  percent: number;
}

export interface CoverageReading {
  /** False when no reporting Outlet is known — the « 0 média » state. */
  covered: boolean;
  /** The bar's segments in coverageOrder — only groups with Coverage,
   *  so both readings draw the same segments. */
  segments: CoverageSegment[];
}

export function coverageReading(
  counts: Record<CoverageGroup, number>,
  shares: Record<CoverageGroup, number>,
  mode: ReadingMode,
): CoverageReading {
  // Covered is the counts' call in both modes: the media count never
  // reads « 0 média » for a reported Story, Reach or not.
  const covered = coverageOrder.some((group) => counts[group] > 0);
  const scale = mode === 'coverage' ? counts : shares;
  const total = coverageOrder.reduce((sum, group) => sum + scale[group], 0);
  return {
    covered,
    segments: coverageOrder
      .filter((group) => counts[group] > 0)
      .map((group) => {
        const weight = total > 0 ? scale[group] / total : 0;
        return { group, weight, percent: Math.round(weight * 100) };
      }),
  };
}

/**
 * The leading segment of a reading — the « 46 % droite » of the meta
 * line. Ties go to the first group in coverageOrder (gauche before
 * droite, matching the bar's segment order). Null when nothing is
 * covered.
 */
export function dominantSegment(
  reading: CoverageReading,
): CoverageSegment | null {
  if (!reading.covered) return null;
  const [first, ...rest] = reading.segments;
  if (first == null) return null;
  return rest.reduce(
    (leader, segment) => (segment.weight > leader.weight ? segment : leader),
    first,
  );
}

/** « 0 média », « 1 média », « 7 médias ». */
export function mediaCount(count: number): string {
  return `${count} média${count > 1 ? 's' : ''}`;
}

/**
 * The coverage said aloud — the bar's accessible name on the web, part
 * of the card's label in the app: « Couverture : 3 médias sur 30 —
 * 2 gauche, 0 centre, 1 droite ». Always the Couverture: the default
 * meaning never silently changes with the mode.
 */
export function coverageLabel(
  counts: Record<CoverageGroup, number>,
  reporting: number,
  totalOutlets: number,
): string {
  const breakdown = coverageOrder
    .map((group) => `${counts[group]} ${LEANING_LABELS[group].toLowerCase()}`)
    .join(', ');
  return `Couverture : ${mediaCount(reporting)} sur ${totalOutlets} — ${breakdown}`;
}
