import { describe, expect, it } from 'vitest';
import { displayableImage } from './displayable-image.ts';
import type { Article, Outlet } from './index.ts';

/**
 * The one image rule (displayable-image.ts): what image, if any, an
 * Article may display — its exact feed URL, its Photo credit line and
 * its Article's URL.
 */

const lemonde: Outlet = {
  id: 'lemonde',
  name: 'Le Monde',
  leaning: 'centre-gauche',
  paywall: 'partial',
  site: 'https://www.lemonde.fr',
  feeds: { une: 'https://www.lemonde.fr/rss/une.xml' },
  reach: { value: 100, unit: 'visits', source: 'test', asOf: '2026-08' },
};

function article(overrides: Partial<Article> = {}): Article {
  return {
    id: 'a1',
    outletId: 'lemonde',
    headline: 'Titre',
    url: 'https://www.lemonde.fr/a/1.html',
    publishedAt: '2026-10-06T10:00:00Z',
    frontPage: false,
    kind: 'news',
    ...overrides,
  };
}

describe('displayableImage', () => {
  it('gives the feed URL, « Photo : <Outlet> » and the Article URL', () => {
    const image = displayableImage(
      article({ imageUrl: 'https://img.lemonde.fr/photo.jpg?w=1200' }),
      lemonde,
    );
    expect(image).toEqual({
      url: 'https://img.lemonde.fr/photo.jpg?w=1200',
      credit: 'Photo : Le Monde',
      articleUrl: 'https://www.lemonde.fr/a/1.html',
    });
  });

  it('gives nothing when the Article has no image', () => {
    expect(displayableImage(article(), lemonde)).toBeUndefined();
  });

  it('gives nothing when the Outlet is not in the config', () => {
    const image = displayableImage(
      article({ outletId: 'gone', imageUrl: 'https://gone.fr/photo.jpg' }),
      undefined,
    );
    expect(image).toBeUndefined();
  });
});
