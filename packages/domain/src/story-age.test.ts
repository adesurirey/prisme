import { describe, expect, it } from 'vitest';

import { formatStoryAge, formatStoryAgeLong } from './story-age.ts';

const NOW = Date.parse('2026-11-10T12:00:00Z');
const ago = (ms: number) => NOW - ms;
const MIN = 60_000;
const H = 60 * MIN;

describe('formatStoryAge', () => {
  it('floors at « 1 min » under a minute', () => {
    expect(formatStoryAge(ago(0), NOW)).toBe('1 min');
    expect(formatStoryAge(ago(30_000), NOW)).toBe('1 min');
  });

  it('counts minutes under an hour', () => {
    expect(formatStoryAge(ago(MIN), NOW)).toBe('1 min');
    expect(formatStoryAge(ago(59 * MIN), NOW)).toBe('59 min');
  });

  it('counts whole hours under a day, truncated', () => {
    expect(formatStoryAge(ago(H), NOW)).toBe('1h');
    expect(formatStoryAge(ago(H + 59 * MIN), NOW)).toBe('1h');
    expect(formatStoryAge(ago(23 * H), NOW)).toBe('23h');
  });

  it('counts days from 24 hours on', () => {
    expect(formatStoryAge(ago(24 * H), NOW)).toBe('1j');
    expect(formatStoryAge(ago(50 * H), NOW)).toBe('2j');
  });

  it('renders nothing for a missing, invalid or future instant', () => {
    expect(formatStoryAge(undefined, NOW)).toBe('');
    expect(formatStoryAge(Number.NaN, NOW)).toBe('');
    expect(formatStoryAge(NOW + H, NOW)).toBe('');
  });
});

describe('formatStoryAgeLong', () => {
  it('spells the units out, singular at 1', () => {
    expect(formatStoryAgeLong(ago(0), NOW)).toBe('il y a 1 minute');
    expect(formatStoryAgeLong(ago(12 * MIN), NOW)).toBe('il y a 12 minutes');
    expect(formatStoryAgeLong(ago(H), NOW)).toBe('il y a 1 heure');
    expect(formatStoryAgeLong(ago(3 * H), NOW)).toBe('il y a 3 heures');
    expect(formatStoryAgeLong(ago(24 * H), NOW)).toBe('il y a 1 jour');
    expect(formatStoryAgeLong(ago(50 * H), NOW)).toBe('il y a 2 jours');
  });

  it('renders nothing for a missing, invalid or future instant', () => {
    expect(formatStoryAgeLong(undefined, NOW)).toBe('');
    expect(formatStoryAgeLong(NOW + H, NOW)).toBe('');
  });
});
