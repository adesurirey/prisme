import type { ActivityBin } from '@prisme/domain';
import { light } from '@prisme/tokens';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PixelRatio, processColor } from 'react-native';

import { ActivityChart } from './ActivityChart';

/**
 * The story page's coverage chronology (issue #224), the web's
 * ActivityChart ported to react-native-svg: stacked rects per bin in
 * coverage order, edges snapped to device pixels, about four Paris-time
 * ticks, one image label.
 */

const HOUR = 3_600_000;
const DAY = 86_400_000;

const bin = (
  isoStart: string,
  counts: ActivityBin['counts'] = { gauche: 0, centre: 0, droite: 0 },
): ActivityBin => ({
  start: Date.parse(isoStart),
  end: Date.parse(isoStart) + HOUR,
  counts,
  total: counts.gauche + counts.centre + counts.droite,
});

// The web test's fixture: 16:00 UTC is 18h Paris (CEST).
const bins: ActivityBin[] = [
  bin('2026-10-22T15:00:00Z'),
  bin('2026-10-22T16:00:00Z', { gauche: 3, centre: 2, droite: 1 }),
  bin('2026-10-22T17:00:00Z'),
  bin('2026-10-22T18:00:00Z', { gauche: 0, centre: 0, droite: 2 }),
];

const rect = (id: string) => screen.getByTestId(id).props;
// The tick row is hidden from screen readers: the image label speaks.
const ticks = () =>
  screen.getAllByTestId('activity-tick', { includeHiddenElements: true });

/** The chart draws in points once it knows its width (onLayout). */
async function renderAt(chartBins: ActivityBin[], width: number) {
  await render(<ActivityChart bins={chartBins} />);
  await fireEvent(screen.getByTestId('activity-plot'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width, height: 48 } },
  });
}

const box = (id: string) => {
  const { x, y, width, height } = rect(id);
  return [x, y, width, height].map(Number);
};

describe('the coverage chronology (issue #224)', () => {
  test('stacks each bin bottom-up in coverage order, scaled to the peak bin', async () => {
    // 4 bins over 240 pt: 60 pt each. Peak total 6 over 48 pt: gauche 3
    // → 24, centre 2 → 16, droite 1 → 8.
    await renderAt(bins, 240);
    expect(box('activity-bar-1-gauche')).toEqual([60, 24, 60, 24]);
    expect(box('activity-bar-1-centre')).toEqual([60, 8, 60, 16]);
    expect(box('activity-bar-1-droite')).toEqual([60, 0, 60, 8]);
    expect(box('activity-bar-3-droite')).toEqual([180, 32, 60, 16]);
  });

  test('snaps every edge to a device pixel: bars and segments meet, no seam', async () => {
    // 3 bins over 100 pt and a 3-way split: every raw edge is fractional.
    const thirds = [
      bin('2026-10-22T15:00:00Z', { gauche: 1, centre: 1, droite: 1 }),
      bin('2026-10-22T16:00:00Z', { gauche: 1, centre: 1, droite: 1 }),
      bin('2026-10-22T17:00:00Z', { gauche: 1, centre: 1, droite: 1 }),
    ];
    await renderAt(thirds, 100);
    const onPixel = (v: number) =>
      expect(v).toBe(PixelRatio.roundToNearestPixel(v));
    for (const i of [0, 1, 2]) {
      const [gx, gy, gw, gh] = box(`activity-bar-${i}-gauche`);
      const [, cy, , ch] = box(`activity-bar-${i}-centre`);
      const [, dy] = box(`activity-bar-${i}-droite`);
      [gx, gw, gy, gh, cy, ch].forEach(onPixel);
      // Stacked segments share their boundary; the stack spans 0–48.
      expect(cy + ch).toBe(gy);
      expect(dy + box(`activity-bar-${i}-droite`)[3]!).toBe(cy);
      expect(gy + gh).toBe(48);
      expect(dy).toBe(0);
    }
    // Neighboring bars share their edge; the last ends at the width.
    const [x0, , w0] = box('activity-bar-0-gauche');
    const [x1, , w1] = box('activity-bar-1-gauche');
    const [x2, , w2] = box('activity-bar-2-gauche');
    expect(x0).toBe(0);
    expect(x0 + w0).toBe(x1);
    expect(x1 + w1).toBe(x2);
    expect(x2 + w2).toBe(100);
  });

  test('draws no bar before it knows its width', async () => {
    await render(<ActivityChart bins={bins} />);
    expect(screen.queryAllByTestId(/^activity-bar-/)).toEqual([]);
  });

  test('skips zero counts: one rect per nonzero group, bins then groups', async () => {
    await renderAt(bins, 240);
    const ids = screen
      .getAllByTestId(/^activity-bar-/)
      .map((node) => node.props.testID);
    expect(ids).toEqual([
      'activity-bar-1-gauche',
      'activity-bar-1-centre',
      'activity-bar-1-droite',
      'activity-bar-3-droite',
    ]);
  });

  test('fills each segment with its group color', async () => {
    await renderAt(bins, 240);
    expect(rect('activity-bar-1-gauche').fill.payload).toBe(
      processColor(light.gauche),
    );
  });

  test('marks one tick per bin when few, in Paris time, the last right-aligned', async () => {
    await render(<ActivityChart bins={bins} />);
    const placed = ticks();
    expect(placed.map((tick) => tick.props.children)).toEqual([
      '17h',
      '18h',
      '19h',
      '20h',
    ]);
    const style = (i: number) =>
      Object.assign({}, ...[placed[i]!.props.style].flat(3));
    expect(style(0).left).toBe('0%');
    expect(style(2).left).toBe('50%');
    expect(style(3).left).toBeUndefined();
    expect(style(3).right).toBe('25%');
  });

  test('thins the ticks to about four on a day-scale axis', async () => {
    const week: ActivityBin[] = Array.from({ length: 7 }, (_, i) => ({
      start: Date.UTC(2026, 9, 17 + i, 12),
      end: Date.UTC(2026, 9, 17 + i, 12) + DAY,
      counts: { gauche: 1, centre: 0, droite: 0 },
      total: 1,
    }));
    await render(<ActivityChart bins={week} />);
    // n = 7 → 0, round(7/3) = 2, round(14/3) = 5, 6.
    expect(ticks().map((tick) => tick.props.children)).toEqual([
      '17 oct.',
      '19 oct.',
      '22 oct.',
      '23 oct.',
    ]);
  });

  test('reads as one image: count, span and peak', async () => {
    await render(<ActivityChart bins={bins} />);
    expect(
      screen.getByLabelText(
        'Chronologie des publications : 8 articles sur 4 heures, pic à 18h',
      ).props.accessibilityRole,
    ).toBe('image');
  });
});
