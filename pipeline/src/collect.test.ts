import type { Outlet } from '@prisme/domain';
import { describe, expect, it } from 'vitest';
import { collect, contributionSummary, type Fetcher } from './collect.ts';

const NOW = new Date('2026-10-07T14:00:00Z');

const outlet = (feeds: Outlet['feeds']): Outlet => ({
  id: 'le-parisien',
  name: 'Le Parisien',
  leaning: 'centre',
  paywall: 'partial',
  site: 'https://www.leparisien.fr',
  feeds,
  reach: { value: 1000000, unit: 'visits', source: 'test', asOf: '2026-08' },
  imagePolicy: { display: 'shown', withdrawn: [] },
});

const fetcher =
  (feeds: Record<string, string>): Fetcher =>
  async (url) => {
    const xml = feeds[url];
    if (xml == null) throw new Error(`unexpected fetch: ${url}`);
    return xml;
  };

let counter = 0;

/** An undated RSS channel: title and link only, like Le Parisien's feeds. */
const undatedFeed = (
  urls: string[],
  lastBuildDate?: string,
): string => `<?xml version="1.0"?>
  <rss version="2.0"><channel>
    ${lastBuildDate ? `<lastBuildDate>${lastBuildDate}</lastBuildDate>` : ''}
    ${urls
      .map(
        (url) =>
          `<item><title>Titre ${++counter}</title><link>${url}</link></item>`,
      )
      .join('\n    ')}
  </channel></rss>`;

const LATEST = 'https://feeds.leparisien.fr/leparisien/rss';
const UNE = 'https://feeds.leparisien.fr/leparisien/rss/une';

const parisienUrl = (day: string, n: number) =>
  `https://www.leparisien.fr/section/histoire-${day}-ABC${String(n).padStart(3, '0')}.php`;

describe('contributionSummary — per-outlet build-log guard (issue #35)', () => {
  it('counts articles per outlet and flags outlets contributing zero', () => {
    const a = outlet({ latest: LATEST });
    const b = {
      ...outlet({ latest: LATEST }),
      id: 'silencieux',
      name: 'Silencieux',
    };
    const article = (o: Outlet) => ({
      id: 'x',
      outletId: o.id,
      headline: 'h',
      url: 'https://example.com/a',
      publishedAt: '2026-10-07T00:00:00Z',
      frontPage: false,
    });

    const { counts, zero } = contributionSummary(
      [a, b],
      [article(a), article(a)],
    );
    expect(counts).toEqual([
      ['le-parisien', 2],
      ['silencieux', 0],
    ]);
    expect(zero).toEqual(['silencieux']);
  });
});

describe('collect — Undated Articles (ADR-0007)', () => {
  it('collects undated articles dated to their Publication day from the URL', async () => {
    const feed = undatedFeed([
      parisienUrl('07-10-2026', 1),
      parisienUrl('07-10-2026', 2),
    ]);

    const { articles } = await collect(
      [outlet({ latest: LATEST })],
      fetcher({ [LATEST]: feed }),
      NOW,
    );

    expect(articles).toHaveLength(2);
    expect(articles[0].publishedAt).toBe('2026-10-07T14:00:00.000Z');
    expect(articles[0].datedAtCollection).toBe(true);
  });

  it('caps the latest feed at the 20 most recent items, in feed order for undated feeds', async () => {
    const urls = Array.from({ length: 25 }, (_, i) =>
      parisienUrl('07-10-2026', i),
    );
    const { articles } = await collect(
      [outlet({ latest: LATEST })],
      fetcher({
        [LATEST]: undatedFeed(urls, 'Wed, 07 Oct 2026 13:00:00 +0200'),
      }),
      NOW,
    );

    expect(articles).toHaveLength(20);
    const kept = new Set(articles.map((a) => a.url));
    // The first 20 feed items survive; the tail does not.
    expect(kept.has(urls[0])).toBe(true);
    expect(kept.has(urls[19])).toBe(true);
    expect(kept.has(urls[20])).toBe(false);
  });

  it('drops articles whose Publication day is outside the 24h window', async () => {
    const { articles } = await collect(
      [outlet({ latest: LATEST })],
      fetcher({
        [LATEST]: undatedFeed([
          parisienUrl('07-10-2026', 1),
          parisienUrl('04-10-2026', 2),
        ]),
      }),
      NOW,
    );

    expect(articles).toHaveLength(1);
    expect(articles[0].url).toBe(parisienUrl('07-10-2026', 1));
  });

  it('dates URL-less undated items at collection time while the feed is fresh', async () => {
    const { articles } = await collect(
      [outlet({ latest: LATEST })],
      fetcher({
        [LATEST]: undatedFeed(
          ['https://www.leparisien.fr/etudiant/histoire-ABC123.php'],
          'Wed, 07 Oct 2026 13:00:00 +0200',
        ),
      }),
      NOW,
    );

    expect(articles).toHaveLength(1);
    expect(articles[0].publishedAt).toBe('2026-10-07T14:00:00.000Z');
    expect(articles[0].datedAtCollection).toBe(true);
  });

  it('drops undated items when the feed is stale, and logs a failure', async () => {
    const { articles, failures } = await collect(
      [outlet({ latest: LATEST })],
      fetcher({
        [LATEST]: undatedFeed(
          ['https://www.leparisien.fr/etudiant/histoire-ABC123.php'],
          'Sun, 04 Oct 2026 13:00:00 +0200',
        ),
      }),
      NOW,
    );

    expect(articles).toHaveLength(0);
    expect(failures).toHaveLength(1);
    expect(failures[0].outletId).toBe('le-parisien');
  });

  it('keeps URL-dated articles even when the feed is stale', async () => {
    const { articles, failures } = await collect(
      [outlet({ latest: LATEST })],
      fetcher({
        [LATEST]: undatedFeed(
          [parisienUrl('07-10-2026', 1)],
          'Sun, 04 Oct 2026 13:00:00 +0200',
        ),
      }),
      NOW,
    );

    expect(failures).toHaveLength(0);
    expect(articles).toHaveLength(1);
  });
});

describe('collect — Front page is declared, never inferred (ADR-0008)', () => {
  it('marks front page only for une-feed articles; latest-feed articles stay unflagged', async () => {
    const { articles } = await collect(
      [outlet({ une: UNE, latest: LATEST })],
      fetcher({
        [UNE]: undatedFeed([parisienUrl('07-10-2026', 1)]),
        [LATEST]: undatedFeed([parisienUrl('07-10-2026', 2)]),
      }),
      NOW,
    );

    const byUrl = new Map(articles.map((a) => [a.url, a]));
    expect(byUrl.get(parisienUrl('07-10-2026', 1))?.frontPage).toBe(true);
    expect(byUrl.get(parisienUrl('07-10-2026', 2))?.frontPage).toBe(false);
  });

  it('prefers the une-feed copy when an article appears in both feeds', async () => {
    const url = parisienUrl('07-10-2026', 1);
    const { articles } = await collect(
      [outlet({ une: UNE, latest: LATEST })],
      fetcher({
        [UNE]: undatedFeed([url]),
        [LATEST]: undatedFeed([url]),
      }),
      NOW,
    );

    expect(articles).toHaveLength(1);
    expect(articles[0].frontPage).toBe(true);
  });
});

describe('collect — teaser accumulation, never overwrite (ADR-0027)', () => {
  const feedWithTeaser = (urls: string[]): string => `<?xml version="1.0"?>
  <rss version="2.0"><channel>
    ${urls
      .map(
        (url) =>
          `<item><title>Titre</title><link>${url}</link><description>Teaser ${url.match(/ABC(\d+)/)?.[1]}</description></item>`,
      )
      .join('\n    ')}
  </channel></rss>`;

  it('returns the une-feed teaser when both feeds carry one — first writer wins', async () => {
    const url = parisienUrl('07-10-2026', 1);
    const { teasers } = await collect(
      [outlet({ une: UNE, latest: LATEST })],
      fetcher({
        [UNE]: feedWithTeaser([url]),
        [LATEST]: feedWithTeaser([url]),
      }),
      NOW,
    );

    expect(teasers).toHaveLength(1);
    expect([...teasers.values()][0]).toMatch(/001$/);
  });
});

describe('collect — the photo credit travels with the image (ADR-0046)', () => {
  const photoFeed = `<?xml version="1.0"?>
  <rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/"><channel>
    <item>
      <title>Avec crédit</title>
      <link>${parisienUrl('07-10-2026', 1)}</link>
      <pubDate>Wed, 07 Oct 2026 12:00:00 +0200</pubDate>
      <description>TEASER-SECRET</description>
      <media:content url="https://img.exemple.fr/1.jpg">
        <media:description type="plain">LEGENDE-SECRETE</media:description>
        <media:title>TITRE-MEDIA-SECRET</media:title>
        <media:credit scheme="urn:ebu">KENZO TRIBOUILLARD/AFP</media:credit>
      </media:content>
    </item>
    <item>
      <title>Sans crédit</title>
      <link>${parisienUrl('07-10-2026', 2)}</link>
      <pubDate>Wed, 07 Oct 2026 11:00:00 +0200</pubDate>
      <media:content url="https://img.exemple.fr/2.jpg"/>
    </item>
  </channel></rss>`;

  it('stores the credit on the Article beside its image URL, and only when the feed has one', async () => {
    const { articles } = await collect(
      [outlet({ latest: LATEST })],
      fetcher({ [LATEST]: photoFeed }),
      NOW,
    );
    const credited = articles.find((a) => a.headline === 'Avec crédit')!;
    const plain = articles.find((a) => a.headline === 'Sans crédit')!;
    expect(credited.imageUrl).toBe('https://img.exemple.fr/1.jpg');
    expect(credited.photoCredit).toBe('KENZO TRIBOUILLARD/AFP');
    expect(plain.imageUrl).toBe('https://img.exemple.fr/2.jpg');
    expect('photoCredit' in plain).toBe(false);
  });

  it('keeps no caption, description or teaser text anywhere in the collected Articles', async () => {
    const { articles } = await collect(
      [outlet({ latest: LATEST })],
      fetcher({ [LATEST]: photoFeed }),
      NOW,
    );
    const serialized = JSON.stringify(articles);
    expect(serialized).not.toContain('LEGENDE-SECRETE');
    expect(serialized).not.toContain('TITRE-MEDIA-SECRET');
    expect(serialized).not.toContain('TEASER-SECRET');
  });
});
