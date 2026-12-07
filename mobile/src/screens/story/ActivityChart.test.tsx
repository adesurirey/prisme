import type { ActivityBin } from '@prisme/domain';
import { light } from '@prisme/tokens';
import { render, screen } from '@testing-library/react-native';
import { processColor } from 'react-native';

import { ActivityChart } from './ActivityChart';

/**
 * The story page's coverage chronology (issue #224), the web's
 * ActivityChart ported to react-native-svg: stacked rects per bin in
 * coverage order, about four Paris-time ticks, one image label.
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

describe('the coverage chronology (issue #224)', () => {
  test('stacks each bin bottom-up in coverage order, scaled to the peak bin', async () => {
    await render(<ActivityChart bins={bins} />);
    // Peak total 6: gauche 3 → 50, centre 2 → 33.3, droite 1 → 16.7.
    const gauche = rect('activity-bar-1-gauche');
    const centre = rect('activity-bar-1-centre');
    const droite = rect('activity-bar-1-droite');
    expect(Number(gauche.height)).toBeCloseTo(50);
    expect(Number(gauche.y)).toBeCloseTo(50);
    expect(Number(centre.height)).toBeCloseTo(100 / 3);
    expect(Number(centre.y)).toBeCloseTo(50 - 100 / 3);
    expect(Number(droite.height)).toBeCloseTo(100 / 6);
    expect(Number(droite.y)).toBeCloseTo(0);
    const last = rect('activity-bar-3-droite');
    expect(Number(last.height)).toBeCloseTo(100 / 3);
    expect(Number(last.y)).toBeCloseTo(100 - 100 / 3);
  });

  test('skips zero counts: one rect per nonzero group, bins then groups', async () => {
    await render(<ActivityChart bins={bins} />);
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

  test('fills each segment with its group color, one bin per viewBox unit', async () => {
    await render(<ActivityChart bins={bins} />);
    const gauche = rect('activity-bar-1-gauche');
    expect(Number(gauche.x)).toBe(1);
    expect(Number(gauche.width)).toBe(1);
    expect(gauche.fill.payload).toBe(processColor(light.gauche));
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
