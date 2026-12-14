import { describe, expect, it } from 'vitest';
import { pickStoryImage } from './cover.ts';
import type { Article, Outlet, Story } from './index.ts';

/**
 * The cover rule (cover.ts): the freshest news/live Article with a
 * displayable image wins, ties by id. No Leaning, no quality rating.
 */

function outlet(id: string): Outlet {
  return {
    id,
    name: id,
    leaning: 'centre',
    paywall: 'none',
    site: `https://${id}.fr`,
    feeds: { latest: `https://${id}.fr/rss` },
    reach: { value: 100, unit: 'visits', source: 'test', asOf: '2026-08' },
    imagePolicy: { display: 'shown', withdrawn: [] },
  };
}

/** The config: every Outlet these cases use, except `gone`. */
const byId = new Map(
  ['lemonde', 'lefigaro', 'bfmtv'].map((id) => [id, outlet(id)]),
);

/** The same config, with one Outlet's image policy changed. */
function withPolicy(
  id: string,
  imagePolicy: Outlet['imagePolicy'],
): Map<string, Outlet> {
  return new Map([...byId, [id, { ...outlet(id), imagePolicy }]]);
}

function article(id: string, overrides: Partial<Article> = {}): Article {
  return {
    id,
    outletId: 'lemonde',
    headline: `Titre ${id}`,
    url: `https://lemonde.fr/a/${id}`,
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

const at = (hour: number) =>
  `2026-10-06T${String(hour).padStart(2, '0')}:00:00Z`;

describe('pickStoryImage', () => {
  it('the newest candidate wins, whatever its URL', () => {
    const articles = [
      article('old', {
        imageUrl: 'https://x.fr/a.jpg',
        publishedAt: at(9),
      }),
      article('new', {
        imageUrl: 'https://x.fr/b.jpg',
        publishedAt: at(14),
      }),
    ];
    expect(pickStoryImage(story(articles), byId)?.id).toBe('new');
  });

  it('a poor-image Outlet is last resort, whatever its freshness', () => {
    const articles = [
      article('tv-new', {
        outletId: 'bfmtv',
        imageUrl: 'https://x.fr/still.jpg',
        publishedAt: at(14),
      }),
      article('print-old', {
        imageUrl: 'https://x.fr/a.jpg',
        publishedAt: at(2),
      }),
    ];
    expect(pickStoryImage(story(articles), byId)?.id).toBe('print-old');
  });

  it('a poor-image Outlet wins when nothing else offers an image', () => {
    const articles = [
      article('tv-only', {
        outletId: 'bfmtv',
        imageUrl: 'https://x.fr/still.jpg',
        publishedAt: at(14),
      }),
    ];
    expect(pickStoryImage(story(articles), byId)?.id).toBe('tv-only');
  });

  it('an editorial never supplies the image (ADR-0011)', () => {
    const articles = [
      article('opinion', {
        kind: 'opinion',
        imageUrl: 'https://x.fr/op.jpg',
        publishedAt: at(14),
      }),
      article('news', {
        imageUrl: 'https://x.fr/news.jpg',
        publishedAt: at(10),
      }),
    ];
    expect(pickStoryImage(story(articles), byId)?.id).toBe('news');
  });

  it('not_news Articles are never candidates', () => {
    const articles = [
      article('not-news', {
        kind: 'not_news',
        imageUrl: 'https://x.fr/n.jpg',
        publishedAt: at(14),
      }),
      article('plain', {
        imageUrl: 'https://x.fr/y.jpg',
        publishedAt: at(12),
      }),
    ];
    expect(pickStoryImage(story(articles), byId)?.id).toBe('plain');
  });

  it('returns undefined when no Article has an image', () => {
    expect(pickStoryImage(story([article('a')]), byId)).toBeUndefined();
  });

  it('skips an image whose Outlet is not in the config', () => {
    const articles = [
      article('unknown-new', {
        outletId: 'gone',
        imageUrl: 'https://gone.fr/a.jpg',
        publishedAt: at(14),
      }),
      article('known-old', {
        outletId: 'lefigaro',
        imageUrl: 'https://x.fr/b.jpg',
        publishedAt: at(9),
      }),
    ];
    expect(pickStoryImage(story(articles), byId)?.id).toBe('known-old');
  });

  it("skips a hidden Outlet's image and falls to the next candidate", () => {
    const articles = [
      article('hidden-new', {
        outletId: 'lefigaro',
        imageUrl: 'https://x.fr/hidden.jpg',
        publishedAt: at(14),
      }),
      article('shown-old', {
        imageUrl: 'https://x.fr/shown.jpg',
        publishedAt: at(9),
      }),
    ];
    const hidden = withPolicy('lefigaro', { display: 'hidden', withdrawn: [] });
    expect(pickStoryImage(story(articles), hidden)?.id).toBe('shown-old');
  });

  it('skips a Withdrawn image and falls to the next candidate', () => {
    const articles = [
      article('withdrawn-new', {
        imageUrl: 'https://x.fr/withdrawn.jpg',
        publishedAt: at(14),
      }),
      article('kept-old', {
        imageUrl: 'https://x.fr/kept.jpg',
        publishedAt: at(9),
      }),
    ];
    const withdrawing = withPolicy('lemonde', {
      display: 'shown',
      withdrawn: ['https://x.fr/withdrawn.jpg'],
    });
    expect(pickStoryImage(story(articles), withdrawing)?.id).toBe('kept-old');
  });

  it('returns undefined when every image is hidden or withdrawn', () => {
    const articles = [
      article('hidden', {
        outletId: 'lefigaro',
        imageUrl: 'https://x.fr/hidden.jpg',
        publishedAt: at(14),
      }),
      article('withdrawn', {
        imageUrl: 'https://x.fr/withdrawn.jpg',
        publishedAt: at(9),
      }),
    ];
    const policies = withPolicy('lefigaro', {
      display: 'hidden',
      withdrawn: [],
    });
    policies.set('lemonde', {
      ...outlet('lemonde'),
      imagePolicy: {
        display: 'shown',
        withdrawn: ['https://x.fr/withdrawn.jpg'],
      },
    });
    expect(pickStoryImage(story(articles), policies)).toBeUndefined();
  });

  it('returns undefined when no image is displayable', () => {
    const articles = [
      article('unknown', {
        outletId: 'gone',
        imageUrl: 'https://gone.fr/a.jpg',
      }),
      article('imageless'),
    ];
    expect(pickStoryImage(story(articles), byId)).toBeUndefined();
  });

  it('same-time ties break by id', () => {
    const articles = [
      article('zz', { imageUrl: 'https://x.fr/z.jpg', publishedAt: at(10) }),
      article('aa', { imageUrl: 'https://x.fr/a.jpg', publishedAt: at(10) }),
    ];
    expect(pickStoryImage(story(articles), byId)?.id).toBe('aa');
  });
});
