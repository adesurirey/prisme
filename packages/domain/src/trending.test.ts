import { describe, expect, it } from 'vitest';

import {
  READ_RETENTION_MS,
  type ReadBaseline,
  recordRead,
  trendingIds,
} from './trending.ts';

const HOUR = 3_600_000;
const NOW = 1_800_000_000_000;

describe('recordRead', () => {
  it('records the version read and when, on a first ever read', () => {
    const next = recordRead(null, 'a', NOW - HOUR, NOW);
    expect(next.stories).toEqual({
      a: { readSummarizedAt: NOW - HOUR, readAt: NOW },
    });
  });

  it('records a Story that had no summarizedAt as null', () => {
    const next = recordRead(null, 'a', null, NOW);
    expect(next.stories.a).toEqual({ readSummarizedAt: null, readAt: NOW });
  });

  it('moves the version forward on a fresher read and always stamps readAt', () => {
    const before: ReadBaseline = recordRead(
      null,
      'a',
      NOW - 3 * HOUR,
      NOW - 2 * HOUR,
    );
    const next = recordRead(before, 'a', NOW - HOUR, NOW);
    expect(next.stories.a).toEqual({
      readSummarizedAt: NOW - HOUR,
      readAt: NOW,
    });
  });

  it('never moves the version backwards: a stale read leaves it unchanged', () => {
    const before = recordRead(null, 'a', NOW - HOUR, NOW - 2 * HOUR);
    const next = recordRead(before, 'a', NOW - 5 * HOUR, NOW);
    expect(next.stories.a).toEqual({
      readSummarizedAt: NOW - HOUR,
      readAt: NOW,
    });
  });

  it('counts null as older than any number, in either order', () => {
    const fromNull = recordRead(
      recordRead(null, 'a', null, NOW - HOUR),
      'a',
      5,
      NOW,
    );
    expect(fromNull.stories.a.readSummarizedAt).toBe(5);
    const toNull = recordRead(
      recordRead(null, 'a', 5, NOW - HOUR),
      'a',
      null,
      NOW,
    );
    expect(toNull.stories.a.readSummarizedAt).toBe(5);
  });

  it('leaves the other Stories untouched and does not mutate its input', () => {
    const before = recordRead(null, 'a', NOW - HOUR, NOW - HOUR);
    const snapshot = structuredClone(before);
    const next = recordRead(before, 'b', null, NOW);
    expect(next.stories.a).toEqual(before.stories.a);
    expect(before).toEqual(snapshot);
  });
});

describe('retention', () => {
  it('prunes entries last read more than 7 days ago on write, keeps the rest', () => {
    const old: ReadBaseline = {
      version: 4,
      stories: {
        ancient: { readSummarizedAt: 1, readAt: NOW - READ_RETENTION_MS - 1 },
        edge: { readSummarizedAt: 2, readAt: NOW - READ_RETENTION_MS },
        recent: { readSummarizedAt: 3, readAt: NOW - HOUR },
      },
    };
    const next = recordRead(old, 'fresh', 4, NOW);
    expect(Object.keys(next.stories).sort()).toEqual([
      'edge',
      'fresh',
      'recent',
    ]);
  });

  it('is 7 days', () => {
    expect(READ_RETENTION_MS).toBe(7 * 24 * HOUR);
  });

  it('prunes by readAt, never by version: an old résumé read yesterday stays', () => {
    const old = recordRead(null, 'a', 1, NOW - 24 * HOUR);
    const next = recordRead(old, 'b', null, NOW);
    expect(next.stories.a).toBeDefined();
  });
});

describe('trendingIds', () => {
  const baseline = (entries: Record<string, number | null>): ReadBaseline => ({
    version: 4,
    stories: Object.fromEntries(
      Object.entries(entries).map(([id, readSummarizedAt]) => [
        id,
        { readSummarizedAt, readAt: NOW - HOUR },
      ]),
    ),
  });

  it('badges a read Story whose résumé was rewritten since', () => {
    const ids = trendingIds(
      [{ id: 'a', summarizedAt: NOW }],
      baseline({ a: NOW - HOUR }),
    );
    expect(ids).toEqual(['a']);
  });

  it('never badges a Story with no entry, however fresh its rewrite', () => {
    expect(trendingIds([{ id: 'a', summarizedAt: NOW }], baseline({}))).toEqual(
      [],
    );
    expect(trendingIds([{ id: 'a', summarizedAt: NOW }], null)).toEqual([]);
  });

  it('does not badge when the version read is the current or a newer one', () => {
    const ids = trendingIds(
      [
        { id: 'same', summarizedAt: NOW },
        { id: 'newer', summarizedAt: NOW - HOUR },
      ],
      baseline({ same: NOW, newer: NOW }),
    );
    expect(ids).toEqual([]);
  });

  it('never badges a Story with no summarizedAt', () => {
    const ids = trendingIds(
      [{ id: 'a', summarizedAt: null }],
      baseline({ a: null }),
    );
    expect(ids).toEqual([]);
  });

  it('badges a Story read before it had any summarizedAt', () => {
    const ids = trendingIds(
      [{ id: 'a', summarizedAt: NOW }],
      baseline({ a: null }),
    );
    expect(ids).toEqual(['a']);
  });

  it('is uncapped and keeps list order', () => {
    const order = ['e5', 'e1', 'e4', 'e2', 'e3', 'e6'];
    const ids = trendingIds(
      order.map((id) => ({ id, summarizedAt: NOW })),
      baseline(Object.fromEntries(order.map((id) => [id, NOW - HOUR]))),
    );
    expect(ids).toEqual(order);
  });
});
