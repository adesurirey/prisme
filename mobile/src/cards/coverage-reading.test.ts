import { coverageReading } from './coverage-reading';

// The meta line's two readings (issue #211, web CoverageMeta): the
// worked examples are the fixture's « budget » Story — L'Obs and Le
// Monde (gauche), Le Figaro (droite).
describe('coverageReading', () => {
  it('reads the Couverture: dominant group, its rate, count-based widths', () => {
    expect(
      coverageReading(
        { gauche: 2, centre: 0, droite: 1 },
        { gauche: 0.537, centre: 0, droite: 0.463 },
        'coverage',
      ),
    ).toEqual({
      covered: true,
      dominant: 'gauche',
      rate: 67,
      segments: [
        { group: 'gauche', weight: 2 / 3 },
        { group: 'droite', weight: 1 / 3 },
      ],
    });
  });

  it('reads the Exposition: the same segments, share-based widths and rate', () => {
    expect(
      coverageReading(
        { gauche: 1, centre: 0, droite: 1 },
        { gauche: 0.4655, centre: 0, droite: 0.5345 },
        'exposure',
      ),
    ).toEqual({
      covered: true,
      dominant: 'droite',
      rate: 53,
      segments: [
        { group: 'gauche', weight: 0.4655 },
        { group: 'droite', weight: 0.5345 },
      ],
    });
  });

  it('breaks a tie toward the first group in bar order', () => {
    const reading = (counts: [number, number, number]) =>
      coverageReading(
        { gauche: counts[0], centre: counts[1], droite: counts[2] },
        { gauche: 0, centre: 0, droite: 0 },
        'coverage',
      );
    expect(reading([1, 0, 1])).toMatchObject({ dominant: 'gauche', rate: 50 });
    expect(reading([0, 2, 2])).toMatchObject({ dominant: 'centre', rate: 50 });
  });

  it('keeps a counted Story covered when its Exposition shares are all zero', () => {
    // The web decides « covered » off the counts alone: the media
    // count never reads « 0 média » for a reported Story.
    expect(
      coverageReading(
        { gauche: 1, centre: 0, droite: 0 },
        { gauche: 0, centre: 0, droite: 0 },
        'exposure',
      ),
    ).toMatchObject({ covered: true, rate: 0 });
  });

  it('reads an uncovered Story as no bar and a zero rate, in both modes', () => {
    const none = { gauche: 0, centre: 0, droite: 0 };
    for (const mode of ['coverage', 'exposure'] as const) {
      expect(coverageReading(none, none, mode)).toEqual({
        covered: false,
        dominant: 'gauche',
        rate: 0,
        segments: [],
      });
    }
  });
});
