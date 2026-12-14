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
  imagePolicy: { display: 'shown', withdrawn: [] },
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
  it('gives the feed URL, the Outlet name and the Article URL when the feed names no author', () => {
    const image = displayableImage(
      article({ imageUrl: 'https://img.lemonde.fr/photo.jpg?w=1200' }),
      lemonde,
    );
    expect(image).toEqual({
      url: 'https://img.lemonde.fr/photo.jpg?w=1200',
      credit: 'Le Monde',
      articleUrl: 'https://www.lemonde.fr/a/1.html',
    });
  });

  it('gives nothing when the Article has no image', () => {
    expect(displayableImage(article(), lemonde)).toBeUndefined();
  });

  it("gives nothing when the Outlet's images are hidden", () => {
    const hidden: Outlet = {
      ...lemonde,
      imagePolicy: { display: 'hidden', withdrawn: [] },
    };
    const image = displayableImage(
      article({ imageUrl: 'https://img.lemonde.fr/photo.jpg' }),
      hidden,
    );
    expect(image).toBeUndefined();
  });

  it("gives nothing for a Withdrawn image, and still shows the Outlet's others", () => {
    const withdrawing: Outlet = {
      ...lemonde,
      imagePolicy: {
        display: 'shown',
        withdrawn: ['https://img.lemonde.fr/withdrawn.jpg'],
      },
    };
    expect(
      displayableImage(
        article({ imageUrl: 'https://img.lemonde.fr/withdrawn.jpg' }),
        withdrawing,
      ),
    ).toBeUndefined();
    expect(
      displayableImage(
        article({ imageUrl: 'https://img.lemonde.fr/other.jpg' }),
        withdrawing,
      )?.url,
    ).toBe('https://img.lemonde.fr/other.jpg');
  });

  it('withdraws the exact URL only: another query string is another image', () => {
    const withdrawing: Outlet = {
      ...lemonde,
      imagePolicy: {
        display: 'shown',
        withdrawn: ['https://img.lemonde.fr/photo.jpg?w=1200'],
      },
    };
    const image = displayableImage(
      article({ imageUrl: 'https://img.lemonde.fr/photo.jpg?w=600' }),
      withdrawing,
    );
    expect(image?.url).toBe('https://img.lemonde.fr/photo.jpg?w=600');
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
        'KENZO TRIBOUILLARD/AFP, via Le Monde',
      );
    });

    it('keeps the credit’s case as the feed gives it', () => {
      expect(photo('Jorge Silva/REUTERS')).toBe(
        'Jorge Silva/REUTERS, via Le Monde',
      );
    });

    it('drops « , via <Outlet> » when the credit already names the Outlet, in any case', () => {
      expect(photo('JULIEN MUGUET POUR « LE MONDE »')).toBe(
        'JULIEN MUGUET POUR «\u00A0LE MONDE\u00A0»',
      );
      expect(photo('Service photo le monde')).toBe('Service photo le monde');
    });

    it('sets French typography on the whole line, credit included', () => {
      expect(photo('Libre de droits : AFP')).toBe(
        'Libre de droits\u00A0: AFP, via Le Monde',
      );
    });

    it('falls back to the Outlet alone for a blank credit', () => {
      expect(photo('  ')).toBe('Le Monde');
    });
  });
});
