import type { ActivityBin } from '@prisme/domain';
import { describe, expect, it } from 'vitest';
import {
  activityChartLabel,
  activityStack,
  activityTickIndexes,
} from './activity-chart.ts';

/**
 * The coverage chronology's placement, shared by the web's SVG and the
 * app's react-native-svg port (issue #224): which bins get a tick, how a
 * bin's segments stack, and the chart's one accessible label.
 */

const HOUR = 3_600_000;

const bin = (isoStart: string, counts: ActivityBin['counts']): ActivityBin => ({
  start: Date.parse(isoStart),
  end: Date.parse(isoStart) + HOUR,
  counts,
  total: counts.gauche + counts.centre + counts.droite,
});

describe('activityTickIndexes', () => {
  it('ticks every bin when four or fewer', () => {
    expect(activityTickIndexes(1)).toEqual([0]);
    expect(activityTickIndexes(4)).toEqual([0, 1, 2, 3]);
  });

  it('thins to about four, both ends included', () => {
    expect(activityTickIndexes(7)).toEqual([0, 2, 5, 6]);
    expect(activityTickIndexes(24)).toEqual([0, 8, 16, 23]);
  });
});

describe('activityStack', () => {
  it('stacks nonzero groups bottom-up in coverage order, on a 0–100 scale', () => {
    const segments = activityStack(
      bin('2026-10-22T16:00:00Z', { gauche: 3, centre: 0, droite: 1 }),
      8,
    );
    expect(segments).toEqual([
      { group: 'gauche', y: 62.5, height: 37.5 },
      { group: 'droite', y: 50, height: 12.5 },
    ]);
  });

  it('an empty bin has no segment', () => {
    expect(
      activityStack(
        bin('2026-10-22T16:00:00Z', { gauche: 0, centre: 0, droite: 0 }),
        0,
      ),
    ).toEqual([]);
  });
});

describe('activityChartLabel', () => {
  it('names the chart, then count, span and peak', () => {
    expect(
      activityChartLabel([
        bin('2026-10-22T15:00:00Z', { gauche: 0, centre: 0, droite: 0 }),
        bin('2026-10-22T16:00:00Z', { gauche: 3, centre: 2, droite: 1 }),
      ]),
    ).toBe('Chronologie des publications : 6 articles sur 2 heures, pic à 18h');
  });
});
