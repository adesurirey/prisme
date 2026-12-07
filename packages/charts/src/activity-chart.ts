/**
 * The coverage chronology's placement (« chronologie de couverture »,
 * ADR-0032), shared by the web's SVG and the app's react-native-svg port
 * (issue #224) so both draw the same chart: bins on the x-axis by index
 * (one viewBox unit each), counts on a 0–100 y scale against the peak
 * bin, about four ticks. Pure: no markup.
 */

import {
  type ActivityBin,
  type CoverageGroup,
  coverageOrder,
} from '@prisme/domain';

import { activityAriaLabel, activitySpanLabel } from './activity-labels.ts';

/** About four ticks, always including both ends: every bin when four or
 *  fewer, else the ends and the thirds. */
export function activityTickIndexes(n: number): number[] {
  return n <= 4
    ? Array.from({ length: n }, (_, i) => i)
    : [0, Math.round(n / 3), Math.round((2 * n) / 3), n - 1];
}

/** One group's segment of a bin's bar, in the 0–100 viewBox height. */
export interface ActivitySegment {
  group: CoverageGroup;
  y: number;
  height: number;
}

/** A bin's segments, stacked from the baseline (y = 100) up in coverage
 *  order, scaled so the peak bin `max` reaches the top. Zero counts get
 *  no segment. */
export function activityStack(
  bin: ActivityBin,
  max: number,
): ActivitySegment[] {
  const segments: ActivitySegment[] = [];
  let cumulative = 0;
  for (const group of coverageOrder) {
    const count = bin.counts[group];
    if (count === 0) continue;
    const height = (count / max) * 100;
    segments.push({ group, y: 100 - cumulative - height, height });
    cumulative += height;
  }
  return segments;
}

/** The chart's one accessible label: « Chronologie des publications :
 *  12 articles sur 24 heures, pic à 6h ». */
export function activityChartLabel(bins: ActivityBin[]): string {
  return `Chronologie des publications : ${activityAriaLabel(bins, activitySpanLabel(bins))}`;
}
