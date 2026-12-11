import { describe, expect, it } from 'vitest';
import type { Article, Leaning, Outlet, Story } from './index.ts';
import { storyOverview } from './story-overview.ts';

/**
 * A Story at a glance (story-overview.ts): the figures every card, hero
 * and Story page header shows, read off one Story and the Outlet config.
 */

function outlet(id: string, leaning: Leaning, reach: number): Outlet {
  return {
    id,
    name: id,
    leaning,
    paywall: 'none',
    site: `https://${id}.fr`,
    feeds: { latest: `https://${id}.fr/rss` },
    reach: { value: reach, unit: 'visits', source: 'test', asOf: '2026-08' },
  };
}

function article(
  id: string,
  outletId: string,
  overrides: Partial<Article> = {},
): Article {
  return {
    id,
    outletId,
    headline: `Titre ${id}`,
    url: `https://${outletId}.fr/a/${id}`,
    publishedAt: '2026-10-06T10:00:00Z',
    frontPage: false,
    kind: 'news',
    ...overrides,
  };
}

function story(articles: Article[]): Story {
  return {
    id: 'story1',
    slug: 'sujet',
    title: 'Sujet',
    createdAt: '2026-10-06T10:00:00Z',
    storyDay: '2026-10-06',
    articles,
  };
}

const byId = new Map(
  [
    outlet('liberation', 'gauche', 400),
    outlet('lemonde', 'centre-gauche', 900),
    outlet('lefigaro', 'droite', 100),
    outlet('cnews', 'droite', 100),
  ].map((o) => [o.id, o]),
);

describe('storyOverview', () => {
  it('reads Coverage, Exposition and the reporting Outlets once per Outlet', () => {
    const overview = storyOverview(
      story([
        article('a', 'liberation'),
        article('b', 'lemonde'),
        article('c', 'lemonde'),
        article('d', 'lefigaro'),
      ]),
      byId,
    );
    expect(overview.counts).toEqual({ gauche: 2, centre: 0, droite: 1 });
    expect(overview.reporting).toBe(3);
    // sqrt Reach: 20 + 30 for gauche, 10 for droite, over 60.
    expect(overview.shares.gauche).toBeCloseTo(50 / 60);
    expect(overview.shares.droite).toBeCloseTo(10 / 60);
    expect(overview.shares.centre).toBe(0);
  });

  it('names the Blindspot when both other groups report', () => {
    const overview = storyOverview(
      story([article('a', 'liberation'), article('b', 'lefigaro')]),
      byId,
    );
    expect(overview.blindspots).toEqual(['centre']);
  });

  it('carries the cover Article with its Outlet', () => {
    const overview = storyOverview(
      story([
        article('old', 'liberation', {
          imageUrl: 'https://x/old.jpg',
          publishedAt: '2026-10-06T08:00:00Z',
        }),
        article('new', 'lefigaro', {
          imageUrl: 'https://x/new.jpg',
          publishedAt: '2026-10-06T11:00:00Z',
        }),
      ]),
      byId,
    );
    expect(overview.cover?.id).toBe('new');
    expect(overview.coverOutlet?.id).toBe('lefigaro');
  });

  it('dates the Story from its founding Article', () => {
    const overview = storyOverview(
      story([
        article('a', 'liberation', { publishedAt: '2026-10-06T11:00:00Z' }),
        article('b', 'lefigaro', { publishedAt: '2026-10-06T09:00:00Z' }),
      ]),
      byId,
    );
    expect(overview.founded).toBe(Date.parse('2026-10-06T09:00:00Z'));
  });

  it('reads an empty Story as uncovered, imageless and undated', () => {
    expect(storyOverview(story([]), byId)).toEqual({
      counts: { gauche: 0, centre: 0, droite: 0 },
      shares: { gauche: 0, centre: 0, droite: 0 },
      reporting: 0,
      blindspots: [],
      cover: undefined,
      coverOutlet: undefined,
      founded: undefined,
    });
  });
});
