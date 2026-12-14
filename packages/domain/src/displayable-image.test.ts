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
  it('gives the feed URL, « Photo : <Outlet> » and the Article URL when the feed names no author', () => {
    const image = displayableImage(
      article({ imageUrl: 'https://img.lemonde.fr/photo.jpg?w=1200' }),
      lemonde,
    );
    expect(image).toEqual({
      url: 'https://img.lemonde.fr/photo.jpg?w=1200',
      credit: 'Photo\u00A0: Le Monde',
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

  describe('the credit line', () => {
    const photo = (photoCredit: string | undefined) =>
      displayableImage(
        article({ imageUrl: 'https://img.lemonde.fr/p.jpg', photoCredit }),
        lemonde,
      )?.credit;

    it('names the feed’s credit, then the Outlet it came through', () => {
      expect(photo('KENZO TRIBOUILLARD/AFP')).toBe(
        'Photo\u00A0: KENZO TRIBOUILLARD/AFP, via Le Monde',
      );
    });

    it('keeps the credit’s case as the feed gives it', () => {
      expect(photo('Jorge Silva/REUTERS')).toBe(
        'Photo\u00A0: Jorge Silva/REUTERS, via Le Monde',
      );
    });

    it('drops « , via <Outlet> » when the credit already names the Outlet, in any case', () => {
      expect(photo('JULIEN MUGUET POUR « LE MONDE »')).toBe(
        'Photo\u00A0: JULIEN MUGUET POUR «\u00A0LE MONDE\u00A0»',
      );
      expect(photo('Service photo le monde')).toBe(
        'Photo\u00A0: Service photo le monde',
      );
    });

    it('sets French typography on the whole line, credit included', () => {
      expect(photo('Libre de droits : AFP')).toBe(
        'Photo\u00A0: Libre de droits\u00A0: AFP, via Le Monde',
      );
    });

    it('drops the « Photo » a feed already puts in front of its credit', () => {
      expect(photo('Photo Jorge Silva/REUTERS')).toBe(
        'Photo\u00A0: Jorge Silva/REUTERS, via Le Monde',
      );
      expect(photo('PHOTO GENYA SAVILOV/AFP')).toBe(
        'Photo\u00A0: GENYA SAVILOV/AFP, via Le Monde',
      );
      expect(photo('photo : Marko Djurica/REUTERS')).toBe(
        'Photo\u00A0: Marko Djurica/REUTERS, via Le Monde',
      );
    });

    it('keeps credits that merely start with the letters', () => {
      expect(photo('PHOTO12/Alamy')).toBe(
        'Photo\u00A0: PHOTO12/Alamy, via Le Monde',
      );
      expect(photo('Photographe Jean Dupont')).toBe(
        'Photo\u00A0: Photographe Jean Dupont, via Le Monde',
      );
    });

    it('falls back to the Outlet alone for a blank credit', () => {
      expect(photo('  ')).toBe('Photo\u00A0: Le Monde');
    });
  });
});
