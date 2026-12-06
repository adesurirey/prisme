import { describe, expect, it } from 'vitest';
import { breakableHeadline } from './breakable-headline.ts';

describe('breakableHeadline', () => {
  it('breaks word-joining no-break spaces so long headlines wrap', () => {
    expect(breakableHeadline('Assemblée\u00A0nationale\u00A0adopte')).toBe(
      'Assemblée nationale adopte',
    );
  });

  it('keeps the French typographic NBSP next to punctuation', () => {
    expect(breakableHeadline('loi\u00A0: intégrale')).toBe(
      'loi\u00A0: intégrale',
    );
    expect(breakableHeadline('«\u00A0intégrale\u00A0»')).toBe(
      '«\u00A0intégrale\u00A0»',
    );
  });
});
