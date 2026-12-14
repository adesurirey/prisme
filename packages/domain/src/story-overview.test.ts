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
    imagePolicy: { display: 'shown', withdrawn: [] },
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

  it("exposes the cover's displayable image, linked to the cover Article", () => {
    const overview = storyOverview(
      story([
        article('a', 'lefigaro', {
          imageUrl: 'https://x/a.jpg',
          url: 'https://lefigaro.fr/article-a',
        }),
      ]),
      byId,
    );
    expect(overview.coverImage).toEqual({
      url: 'https://x/a.jpg',
      credit: 'lefigaro',
      articleUrl: 'https://lefigaro.fr/article-a',
    });
    expect(overview.coverImage?.articleUrl).toBe(overview.cover?.url);
  });

  it('skips a cover whose Outlet is unknown and falls to the next candidate', () => {
    const overview = storyOverview(
      story([
        article('excluded', 'gone', {
          imageUrl: 'https://gone/new.jpg',
          publishedAt: '2026-10-06T11:00:00Z',
        }),
        article('known', 'liberation', {
          imageUrl: 'https://x/old.jpg',
          publishedAt: '2026-10-06T08:00:00Z',
        }),
      ]),
      byId,
    );
    expect(overview.cover?.id).toBe('known');
    expect(overview.coverOutlet?.id).toBe('liberation');
    expect(overview.coverImage?.url).toBe('https://x/old.jpg');
  });

  it("skips a hidden Outlet's and a withdrawn cover, and falls to the next candidate", () => {
    const policies = new Map(byId);
    policies.set('lefigaro', {
      ...byId.get('lefigaro')!,
      imagePolicy: { display: 'hidden', withdrawn: [] },
    });
    policies.set('lemonde', {
      ...byId.get('lemonde')!,
      imagePolicy: { display: 'shown', withdrawn: ['https://x/withdrawn.jpg'] },
    });
    const overview = storyOverview(
      story([
        article('hidden', 'lefigaro', {
          imageUrl: 'https://x/hidden.jpg',
          publishedAt: '2026-10-06T12:00:00Z',
        }),
        article('withdrawn', 'lemonde', {
          imageUrl: 'https://x/withdrawn.jpg',
          publishedAt: '2026-10-06T11:00:00Z',
        }),
        article('next', 'liberation', {
          imageUrl: 'https://x/next.jpg',
          publishedAt: '2026-10-06T08:00:00Z',
        }),
      ]),
      policies,
    );
    expect(overview.cover?.id).toBe('next');
    expect(overview.coverImage?.url).toBe('https://x/next.jpg');
    // The headlines stay: every Outlet still counts in the Coverage.
    expect(overview.reporting).toBe(3);
  });

  it('has no cover when no image is displayable', () => {
    const overview = storyOverview(
      story([
        article('excluded', 'gone', { imageUrl: 'https://gone/a.jpg' }),
        article('imageless', 'lemonde'),
      ]),
      byId,
    );
    expect(overview.cover).toBeUndefined();
    expect(overview.coverOutlet).toBeUndefined();
    expect(overview.coverImage).toBeUndefined();
  });

  it('keeps the editorial and poor-image rules', () => {
    const overview = storyOverview(
      story([
        article('opinion', 'lemonde', {
          kind: 'opinion',
          imageUrl: 'https://x/op.jpg',
          publishedAt: '2026-10-06T12:00:00Z',
        }),
        article('tv', 'cnews', {
          imageUrl: 'https://x/still.jpg',
          publishedAt: '2026-10-06T11:00:00Z',
        }),
        article('print', 'liberation', {
          imageUrl: 'https://x/print.jpg',
          publishedAt: '2026-10-06T08:00:00Z',
        }),
      ]),
      byId,
    );
    expect(overview.cover?.id).toBe('print');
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
      coverImage: undefined,
      founded: undefined,
    });
  });
});
