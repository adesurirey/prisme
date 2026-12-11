import { describe, expect, it } from 'vitest';
import {
  coverageLabel,
  coverageReading,
  dominantSegment,
  mediaCount,
} from './coverage-reading.ts';

/**
 * The coverage bar's two readings (ADR-0016). The worked examples are a
 * « budget » Story: L'Obs and Le Monde (gauche), Le Figaro (droite).
 */

const none = { gauche: 0, centre: 0, droite: 0 };

describe('coverageReading', () => {
  it('reads the Couverture: count-based widths', () => {
    expect(
      coverageReading(
        { gauche: 2, centre: 0, droite: 1 },
        { gauche: 0.537, centre: 0, droite: 0.463 },
        'coverage',
      ),
    ).toEqual({
      covered: true,
      segments: [
        { group: 'gauche', weight: 2 / 3, percent: 67 },
        { group: 'droite', weight: 1 / 3, percent: 33 },
      ],
    });
  });

  it('reads the Exposition: the same segments, share-based widths', () => {
    expect(
      coverageReading(
        { gauche: 1, centre: 0, droite: 1 },
        { gauche: 0.4655, centre: 0, droite: 0.5345 },
        'exposure',
      ),
    ).toEqual({
      covered: true,
      segments: [
        { group: 'gauche', weight: 0.4655, percent: 47 },
        { group: 'droite', weight: 0.5345, percent: 53 },
      ],
    });
  });

  it('keeps a counted Story covered when its Exposition shares are all zero', () => {
    expect(
      coverageReading({ gauche: 1, centre: 0, droite: 0 }, none, 'exposure'),
    ).toEqual({
      covered: true,
      segments: [{ group: 'gauche', weight: 0, percent: 0 }],
    });
  });

  it('reads an uncovered Story as no bar, in both modes', () => {
    for (const mode of ['coverage', 'exposure'] as const) {
      expect(coverageReading(none, none, mode)).toEqual({
        covered: false,
        segments: [],
      });
    }
  });
});

describe('dominantSegment', () => {
  it('leads with the heaviest segment of the reading', () => {
    const counts = { gauche: 2, centre: 0, droite: 1 };
    const shares = { gauche: 0.3, centre: 0, droite: 0.7 };
    expect(
      dominantSegment(coverageReading(counts, shares, 'coverage')),
    ).toMatchObject({ group: 'gauche', percent: 67 });
    expect(
      dominantSegment(coverageReading(counts, shares, 'exposure')),
    ).toMatchObject({ group: 'droite', percent: 70 });
  });

  it('breaks a tie toward the first group in coverageOrder', () => {
    const counts = { gauche: 0, centre: 1, droite: 1 };
    expect(
      dominantSegment(coverageReading(counts, none, 'coverage'))?.group,
    ).toBe('centre');
  });

  it('never leads with an uncovered group, even without Reach', () => {
    const counts = { gauche: 0, centre: 0, droite: 2 };
    expect(
      dominantSegment(coverageReading(counts, none, 'exposure')),
    ).toMatchObject({ group: 'droite', percent: 0 });
  });

  it('has no leader when nothing is covered', () => {
    expect(dominantSegment(coverageReading(none, none, 'coverage'))).toBe(null);
  });
});

describe('mediaCount', () => {
  it('agrees in number', () => {
    expect([0, 1, 7].map(mediaCount)).toEqual([
      '0 média',
      '1 média',
      '7 médias',
    ]);
  });
});

describe('coverageLabel', () => {
  it('speaks the Couverture breakdown in group order', () => {
    expect(coverageLabel({ gauche: 2, centre: 0, droite: 1 }, 3, 30)).toBe(
      'Couverture : 3 médias sur 30 — 2 gauche, 0 centre, 1 droite',
    );
  });
});
