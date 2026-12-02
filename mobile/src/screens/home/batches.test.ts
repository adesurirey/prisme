import { countLine, visibleCount } from './batches';

// The web's load-more batches (load-more.ts), turned infinite scroll
// (issue #211): 25 Stories, then 25 more per near-end threshold.
describe('visibleCount', () => {
  it('shows the first batch of 25 before any threshold', () => {
    expect(visibleCount(100, 0)).toBe(25);
  });

  it('adds 25 per batch and stops at the end of the list', () => {
    expect(visibleCount(100, 2)).toBe(75);
    expect(visibleCount(60, 1)).toBe(50);
    expect(visibleCount(60, 2)).toBe(60);
    expect(visibleCount(60, 9)).toBe(60);
  });

  it('shows a short list whole', () => {
    expect(visibleCount(12, 0)).toBe(12);
    expect(visibleCount(0, 0)).toBe(0);
  });
});

describe('countLine', () => {
  it('reads like the web footer: count, then the Paris clock with thin spaces', () => {
    // 13:01 UTC is 14:01 in Paris in November (CET).
    expect(countLine(60, '2026-11-11T13:01:30.000Z')).toBe(
      '60 sujets — dernier point à 14\u202Fh\u202F01',
    );
  });
});
