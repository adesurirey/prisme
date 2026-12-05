import { afterEach, describe, expect, it, vi } from 'vitest';
import { publishedLine } from './published-line.ts';

describe('publishedLine', () => {
  afterEach(() => vi.useRealTimers());

  const at = (iso: string) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(iso));
  };

  it('states the stamp once when published and updated in the same minute', () => {
    at('2026-10-07T12:00:00Z');
    expect(publishedLine('2026-10-07T10:00:10Z', '2026-10-07T10:00:40Z')).toBe(
      'Publié aujourd’hui à 12h00',
    );
  });

  it('states the day once, then only the clock, within one day', () => {
    at('2026-10-07T20:00:00Z');
    expect(publishedLine('2026-10-07T10:01:00Z', '2026-10-07T16:45:00Z')).toBe(
      'Publié aujourd’hui à 12h01\u2003mis à jour à 18h45',
    );
  });

  it('carries each half’s own day marker across days', () => {
    at('2026-10-08T12:00:00Z');
    expect(publishedLine('2026-10-07T21:11:00Z', '2026-10-08T07:00:00Z')).toBe(
      'Publié hier à 23h11\u2003mis à jour aujourd’hui à 09h00',
    );
  });

  it('uses absolute dates for older days', () => {
    at('2026-10-20T12:00:00Z');
    expect(publishedLine('2026-10-11T08:00:00Z', '2026-10-12T08:00:00Z')).toBe(
      'Publié le 11 oct. 2026 à 10h00\u2003mis à jour le 12 oct. 2026 à 10h00',
    );
  });

  it('never reads earlier than creation, nor needs an Article', () => {
    at('2026-10-07T12:00:00Z');
    expect(publishedLine('2026-10-07T10:00:00Z', undefined)).toBe(
      'Publié aujourd’hui à 12h00',
    );
    expect(publishedLine('2026-10-07T10:00:00Z', '2026-10-06T10:00:00Z')).toBe(
      'Publié aujourd’hui à 12h00',
    );
  });
});
