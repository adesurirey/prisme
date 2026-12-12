import { type Edition, type Story, storyAddress } from '@prisme/domain';
import fixtureEdition from './__fixtures__/edition.json';
import fixtureOutlets from './__fixtures__/outlets.json';
import {
  type ArtifactCache,
  createEditionClient,
  type EditionSnapshot,
  type FetchResponse,
  type FetchText,
  type StoryCache,
} from './edition-client';

/** In-memory stand-in for the disk cache: the seam the client is tested at. */
class MemoryCache implements ArtifactCache {
  stored: { etag: string | null; body: string } | null = null;

  async read(): Promise<{ etag: string | null; body: string } | null> {
    return this.stored == null ? null : { ...this.stored };
  }

  async write(artifact: { etag: string | null; body: string }): Promise<void> {
    this.stored = { ...artifact };
  }
}

/** In-memory stand-in for the Story disk cache. */
class MemoryStoryCache implements StoryCache {
  entries = new Map<string, { etag: string | null; body: string }>();
  order: string[] = [];

  async read(key: string) {
    const entry = this.entries.get(key);
    return entry == null ? null : { ...entry };
  }

  async write(key: string, artifact: { etag: string | null; body: string }) {
    this.entries.set(key, { ...artifact });
  }

  async remove(key: string) {
    this.entries.delete(key);
  }

  async readOrder() {
    return [...this.order];
  }

  async writeOrder(keys: string[]) {
    this.order = [...keys];
  }
}

function ok(body: string, etag: string): FetchResponse {
  return { status: 200, etag, body };
}

function notModified(): FetchResponse {
  return { status: 304, etag: null, body: null };
}

function editionBody(): string {
  return JSON.stringify(fixtureEdition);
}

function outletsBody(): string {
  return JSON.stringify(fixtureOutlets);
}

function setup(options: { storyCacheLimit?: number } = {}) {
  const caches = { edition: new MemoryCache(), outlets: new MemoryCache() };
  const storyCache = new MemoryStoryCache();
  const fetchText = jest.fn();
  const client = createEditionClient({
    baseUrl: 'https://example.test',
    fetchText,
    caches,
    storyCache,
    ...options,
  });
  return { caches, storyCache, client, fetchText };
}

describe('EditionClient.readCache', () => {
  it('returns the cached pair without touching the network', async () => {
    const { caches, client, fetchText } = setup();
    caches.edition.stored = { etag: '"v1"', body: editionBody() };
    caches.outlets.stored = { etag: '"o1"', body: outletsBody() };

    const snapshot = await client.readCache();

    expect(snapshot?.builtAt).toBe(fixtureEdition.builtAt);
    expect(snapshot?.edition.feedStories.map((story) => story.slug)).toEqual([
      'budget-2027-en-commission',
      'cyclone-veda-antilles',
    ]);
    expect(snapshot?.outlets.map((outlet) => outlet.name)).toEqual([
      "L'Obs",
      'Le Monde',
      'Le Figaro',
    ]);
    expect(fetchText).not.toHaveBeenCalled();
  });

  it('renders null unless the pair is complete and parseable', async () => {
    const { caches, client } = setup();
    caches.edition.stored = { etag: '"v1"', body: editionBody() };
    expect(await client.readCache()).toBeNull();

    caches.outlets.stored = { etag: '"o1"', body: outletsBody() };
    caches.edition.stored = { etag: '"v1"', body: '{not json' };
    expect(await client.readCache()).toBeNull();
  });
});

describe('EditionClient.revalidate', () => {
  it('first open with no cache fetches both artifacts and returns a fresh snapshot', async () => {
    const { caches, client, fetchText } = setup();
    fetchText.mockImplementation(async (url: string) =>
      url.endsWith('/edition.json')
        ? ok(editionBody(), '"v1"')
        : ok(outletsBody(), '"o1"'),
    );

    const result = await client.revalidate();

    expect(result.kind).toBe('fresh');
    if (result.kind !== 'fresh') return;
    expect(result.snapshot.builtAt).toBe(fixtureEdition.builtAt);
    expect(
      result.snapshot.edition.feedStories.map((story) => story.slug),
    ).toEqual(['budget-2027-en-commission', 'cyclone-veda-antilles']);
    expect(result.snapshot.outlets.map((outlet) => outlet.id)).toEqual([
      'lobs',
      'le-monde',
      'le-figaro',
    ]);
    expect(fetchText).toHaveBeenCalledTimes(2);
    // A cold cache sends no If-None-Match.
    for (const call of fetchText.mock.calls) {
      expect(call[1]).toBeNull();
    }
    expect(caches.edition.stored).toEqual({
      etag: '"v1"',
      body: editionBody(),
    });
    expect(caches.outlets.stored).toEqual({
      etag: '"o1"',
      body: outletsBody(),
    });
  });

  it('a 200 replaces the cached edition and re-renders from the new artifact', async () => {
    const { caches, client, fetchText } = setup();
    caches.edition.stored = { etag: '"v1"', body: editionBody() };
    caches.outlets.stored = { etag: '"o1"', body: outletsBody() };
    const rebuilt = JSON.stringify({
      ...fixtureEdition,
      builtAt: '2026-11-11T15:00:00.000Z',
    });
    fetchText.mockImplementation(async (url: string) =>
      url.endsWith('/edition.json') ? ok(rebuilt, '"v2"') : notModified(),
    );

    const result = await client.revalidate();

    expect(result.kind).toBe('fresh');
    if (result.kind !== 'fresh') return;
    expect(result.snapshot.builtAt).toBe('2026-11-11T15:00:00.000Z');
    expect(caches.edition.stored).toEqual({ etag: '"v2"', body: rebuilt });
    // The outlets 304 left its cache exactly as it was.
    expect(caches.outlets.stored).toEqual({
      etag: '"o1"',
      body: outletsBody(),
    });
  });

  it('a network failure keeps the last good artifact and its builtAt', async () => {
    const { caches, client, fetchText } = setup();
    caches.edition.stored = { etag: '"v1"', body: editionBody() };
    caches.outlets.stored = { etag: '"o1"', body: outletsBody() };
    fetchText.mockRejectedValue(new Error('plane mode'));

    const result = await client.revalidate();

    expect(result.kind).toBe('kept');
    if (result.kind !== 'kept') return;
    expect(result.snapshot.builtAt).toBe(fixtureEdition.builtAt);
    expect(result.error).toBeInstanceOf(Error);
    expect(caches.edition.stored).toEqual({
      etag: '"v1"',
      body: editionBody(),
    });
  });

  it('a server failure (500) keeps the last good artifact too', async () => {
    const { caches, client, fetchText } = setup();
    caches.edition.stored = { etag: '"v1"', body: editionBody() };
    caches.outlets.stored = { etag: '"o1"', body: outletsBody() };
    fetchText.mockImplementation(async () => ({
      status: 500,
      etag: null,
      body: null,
    }));

    const result = await client.revalidate();

    expect(result.kind).toBe('kept');
    if (result.kind !== 'kept') return;
    expect(result.snapshot.builtAt).toBe(fixtureEdition.builtAt);
  });

  it('a cold cache with a total failure is unavailable — there is nothing to render', async () => {
    const { client, fetchText } = setup();
    fetchText.mockRejectedValue(new Error('plane mode'));

    const result = await client.revalidate();

    expect(result.kind).toBe('unavailable');
    if (result.kind !== 'unavailable') return;
    expect(result.error).toBeInstanceOf(Error);
  });

  it('a first open where only the edition lands is unavailable, then recovers on the next round', async () => {
    const { caches, client, fetchText } = setup();
    fetchText.mockImplementation(async (url: string) =>
      url.endsWith('/edition.json')
        ? ok(editionBody(), '"v1"')
        : Promise.reject(new Error('plane mode')),
    );

    const first = await client.revalidate();

    expect(first.kind).toBe('unavailable');
    // What did land is cached: the next round completes the pair.
    expect(caches.edition.stored).toEqual({
      etag: '"v1"',
      body: editionBody(),
    });
    fetchText.mockImplementation(async (url: string) =>
      url.endsWith('/edition.json') ? notModified() : ok(outletsBody(), '"o1"'),
    );

    const second = await client.revalidate({ force: true });

    expect(second.kind).toBe('fresh');
    if (second.kind !== 'fresh') return;
    expect(second.snapshot.outlets).toHaveLength(3);
  });

  it("passes the pipeline's activity bins through untouched — no binning, no reshaping", async () => {
    const { client, fetchText } = setup();
    fetchText.mockImplementation(async (url: string) =>
      url.endsWith('/edition.json')
        ? ok(editionBody(), '"v1"')
        : ok(outletsBody(), '"o1"'),
    );

    const result = await client.revalidate();

    if (result.kind !== 'fresh') throw new Error('expected fresh');
    const budget = result.snapshot.edition.feedStories.find(
      (story) => story.slug === 'budget-2027-en-commission',
    );
    // The fixture file is the independent source of truth.
    const fixtureBudget = fixtureEdition.feedStories.find(
      (story) => story.slug === 'budget-2027-en-commission',
    );
    expect(budget?.activity).toEqual(fixtureBudget?.activity);
    expect(budget?.articles).toEqual(fixtureBudget?.articles);
  });

  it('concurrent revalidations share one round; force starts a fresh one', async () => {
    const { client, fetchText } = setup();
    const pending: Array<() => void> = [];
    fetchText.mockImplementation(
      async () =>
        new Promise<FetchResponse>((resolve) => {
          pending.push(() => resolve(ok(editionBody(), '"v1"')));
        }),
    );

    const first = client.revalidate();
    const shared = client.revalidate();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetchText).toHaveBeenCalledTimes(2); // one round: edition + outlets

    for (const resolve of pending.splice(0)) resolve();
    for (const call of [first, shared]) {
      const result = await call;
      expect(result.kind).toBe('fresh');
    }

    const forced = client.revalidate({ force: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetchText).toHaveBeenCalledTimes(4); // a second round started
    for (const resolve of pending.splice(0)) resolve();
    await forced;
  });

  it('a malformed 200 body keeps the last good artifact instead of rendering it', async () => {
    const { caches, client, fetchText } = setup();
    caches.edition.stored = { etag: '"v1"', body: editionBody() };
    caches.outlets.stored = { etag: '"o1"', body: outletsBody() };
    fetchText.mockImplementation(async (url: string) =>
      url.endsWith('/edition.json') ? ok('{not json', '"v2"') : notModified(),
    );

    const result = await client.revalidate();

    expect(result.kind).toBe('kept');
    if (result.kind !== 'kept') return;
    expect(result.snapshot.builtAt).toBe(fixtureEdition.builtAt);
    // The unparseable body never entered the cache.
    expect(caches.edition.stored?.body).toBe(editionBody());
  });

  it('a cached pair revalidates with If-None-Match and 304 keeps the cache as-is', async () => {
    const { caches, client, fetchText } = setup();
    caches.edition.stored = { etag: '"v1"', body: editionBody() };
    caches.outlets.stored = { etag: '"o1"', body: outletsBody() };
    fetchText.mockImplementation(async () => notModified());

    const result = await client.revalidate();

    expect(result.kind).toBe('unchanged');
    if (result.kind !== 'unchanged') return;
    expect(result.snapshot.builtAt).toBe(fixtureEdition.builtAt);
    expect(result.snapshot.edition.stories).toHaveLength(2);
    expect(result.snapshot.outlets).toHaveLength(3);
    expect(fetchText.mock.calls.map((call) => [call[0], call[1]])).toEqual(
      expect.arrayContaining([
        ['https://example.test/edition.json', '"v1"'],
        ['https://example.test/outlets.json', '"o1"'],
      ]),
    );
    // A 304 rewrites nothing.
    expect(caches.edition.stored).toEqual({
      etag: '"v1"',
      body: editionBody(),
    });
    expect(caches.outlets.stored).toEqual({
      etag: '"o1"',
      body: outletsBody(),
    });
  });
});

// --- Stories by path (issue #208, ADR-0044) --------------------------------

const DAY = '2026-11-09';
const SLUG = 'vieux-sujet';
/** The app's half of the address contract (ADR-0043): it caches under the
 *  Story's address key and fetches its data path — the very path the web
 *  build is pinned to emit (web/src/build-output.test.ts). */
const keyOf = (slug: string) => storyAddress({ storyDay: DAY, slug }).key;
const KEY = keyOf(SLUG);
const URL_JSON = `https://example.test${storyAddress({ storyDay: DAY, slug: SLUG }).data}`;

function aStory(slug = SLUG, extra: Partial<Story> = {}): Story {
  return {
    id: `id-${slug}`,
    slug,
    title: `Titre ${slug}`,
    createdAt: '2026-11-09T05:00:00.000Z',
    storyDay: DAY,
    articles: [],
    ...extra,
  };
}

function snapshotOf(edition: Edition): EditionSnapshot {
  return { edition, outlets: [], builtAt: edition.builtAt };
}

const editionFixture = fixtureEdition as unknown as Edition;

describe('EditionClient.resolveStory', () => {
  it('an Edition hit makes no request and touches no cache', async () => {
    const { storyCache, client, fetchText } = setup();

    const result = await client.resolveStory(
      '2026-11-10',
      'budget-2027-en-commission',
      snapshotOf(editionFixture),
    );

    expect(result.kind).toBe('found');
    if (result.kind !== 'found') return;
    expect(result.story.id).toBe('b0a1d2e3f4a5');
    expect(fetchText).not.toHaveBeenCalled();
    expect(storyCache.entries.size).toBe(0);
  });

  it('an off-Edition path with no cache fetches that Story alone and caches it', async () => {
    const { storyCache, client, fetchText } = setup();
    fetchText.mockResolvedValue(ok(JSON.stringify(aStory()), '"s1"'));

    const result = await client.resolveStory(
      DAY,
      SLUG,
      snapshotOf(editionFixture),
    );

    expect(result).toEqual({ kind: 'found', story: aStory() });
    // One request, to the page's path plus .json, unconditional.
    expect(fetchText).toHaveBeenCalledTimes(1);
    expect(fetchText).toHaveBeenCalledWith(URL_JSON, null);
    expect(storyCache.entries.get(KEY)).toEqual({
      etag: '"s1"',
      body: JSON.stringify(aStory()),
    });
  });

  it('works with no Edition snapshot at all — the path alone addresses the Story', async () => {
    const { client, fetchText } = setup();
    fetchText.mockResolvedValue(ok(JSON.stringify(aStory()), '"s1"'));

    expect((await client.resolveStory(DAY, SLUG, null)).kind).toBe('found');
  });

  it('a cached Story reads without the network, then a 304 keeps it', async () => {
    const { storyCache, client, fetchText } = setup();
    storyCache.entries.set(KEY, {
      etag: '"s1"',
      body: JSON.stringify(aStory()),
    });

    expect(await client.readStoryCache(DAY, SLUG)).toEqual(aStory());
    expect(fetchText).not.toHaveBeenCalled();

    fetchText.mockResolvedValue(notModified());
    const result = await client.resolveStory(DAY, SLUG, null);

    expect(result).toEqual({ kind: 'found', story: aStory() });
    // Revalidated with the cached ETag.
    expect(fetchText).toHaveBeenCalledWith(URL_JSON, '"s1"');
  });

  it('readStoryCache is null when nothing is cached or the cached body is malformed', async () => {
    const { storyCache, client } = setup();
    expect(await client.readStoryCache(DAY, SLUG)).toBeNull();

    storyCache.entries.set(KEY, { etag: null, body: '{nope' });
    expect(await client.readStoryCache(DAY, SLUG)).toBeNull();
  });

  it('a 200 replaces the cached Story', async () => {
    const { storyCache, client, fetchText } = setup();
    storyCache.entries.set(KEY, {
      etag: '"s1"',
      body: JSON.stringify(aStory()),
    });
    const grown = aStory(SLUG, { title: 'Titre mis à jour' });
    fetchText.mockResolvedValue(ok(JSON.stringify(grown), '"s2"'));

    const result = await client.resolveStory(DAY, SLUG, null);

    expect(result).toEqual({ kind: 'found', story: grown });
    expect(storyCache.entries.get(KEY)).toEqual({
      etag: '"s2"',
      body: JSON.stringify(grown),
    });
  });

  it('a 404 is gone, and the cache entry is dropped', async () => {
    const { storyCache, client, fetchText } = setup();
    storyCache.entries.set(KEY, {
      etag: '"s1"',
      body: JSON.stringify(aStory()),
    });
    storyCache.order = [KEY];
    fetchText.mockResolvedValue({ status: 404, etag: null, body: null });

    const result = await client.resolveStory(DAY, SLUG, null);

    expect(result).toEqual({ kind: 'gone' });
    expect(storyCache.entries.size).toBe(0);
    expect(storyCache.order).toEqual([]);
    expect(await client.readStoryCache(DAY, SLUG)).toBeNull();
  });

  it('a network failure keeps the cached Story', async () => {
    const { storyCache, client, fetchText } = setup();
    storyCache.entries.set(KEY, {
      etag: '"s1"',
      body: JSON.stringify(aStory()),
    });
    fetchText.mockRejectedValue(new Error('offline'));

    const result = await client.resolveStory(DAY, SLUG, null);

    expect(result).toEqual({ kind: 'found', story: aStory() });
    expect(storyCache.entries.size).toBe(1);
  });

  it('a server error keeps the cached Story', async () => {
    const { storyCache, client, fetchText } = setup();
    storyCache.entries.set(KEY, {
      etag: '"s1"',
      body: JSON.stringify(aStory()),
    });
    fetchText.mockResolvedValue({ status: 500, etag: null, body: null });

    expect((await client.resolveStory(DAY, SLUG, null)).kind).toBe('found');
  });

  it('a failure with nothing cached is unavailable — not gone', async () => {
    const { client, fetchText } = setup();
    fetchText.mockRejectedValue(new Error('offline'));
    expect((await client.resolveStory(DAY, SLUG, null)).kind).toBe(
      'unavailable',
    );

    fetchText.mockResolvedValue({ status: 500, etag: null, body: null });
    expect((await client.resolveStory(DAY, SLUG, null)).kind).toBe(
      'unavailable',
    );
  });

  it('a malformed body is never rendered nor cached', async () => {
    const { storyCache, client, fetchText } = setup();
    fetchText.mockResolvedValue(ok('{not json', '"s1"'));
    expect((await client.resolveStory(DAY, SLUG, null)).kind).toBe(
      'unavailable',
    );

    // Valid JSON that is not a Story, or a Story of another path.
    fetchText.mockResolvedValue(ok('{"hello":1}', '"s1"'));
    expect((await client.resolveStory(DAY, SLUG, null)).kind).toBe(
      'unavailable',
    );
    fetchText.mockResolvedValue(ok(JSON.stringify(aStory('autre')), '"s1"'));
    expect((await client.resolveStory(DAY, SLUG, null)).kind).toBe(
      'unavailable',
    );
    expect(storyCache.entries.size).toBe(0);
  });

  it('a malformed body keeps the cached Story', async () => {
    const { storyCache, client, fetchText } = setup();
    storyCache.entries.set(KEY, {
      etag: '"s1"',
      body: JSON.stringify(aStory()),
    });
    fetchText.mockResolvedValue(ok('{not json', '"s2"'));

    expect(await client.resolveStory(DAY, SLUG, null)).toEqual({
      kind: 'found',
      story: aStory(),
    });
    expect(storyCache.entries.get(KEY)?.etag).toBe('"s1"');
  });

  it('passes the activity bins through untouched — and their absence too', async () => {
    const { client, fetchText } = setup();
    const withBins = editionFixture.stories[0]!;
    const withoutBins = editionFixture.stories[1]!;
    expect(withBins.activity).toBeDefined();
    expect(withoutBins.activity).toBeUndefined();

    for (const story of [withBins, withoutBins]) {
      fetchText.mockResolvedValue(ok(JSON.stringify(story), '"x"'));
      const result = await client.resolveStory(
        story.storyDay,
        story.slug,
        null,
      );
      expect(result.kind).toBe('found');
      if (result.kind !== 'found') return;
      expect(result.story).toEqual(story);
      expect('activity' in result.story).toBe('activity' in story);
    }
  });

  it('never requests a path that is not a plain day and slug', async () => {
    const { client, fetchText } = setup();

    expect((await client.resolveStory('..', 'etc/passwd', null)).kind).toBe(
      'gone',
    );
    expect((await client.resolveStory(DAY, '../edition', null)).kind).toBe(
      'gone',
    );
    expect(fetchText).not.toHaveBeenCalled();
  });

  it('evicts the least recently opened Story past the cap', async () => {
    const { storyCache, client, fetchText } = setup({ storyCacheLimit: 2 });
    const open = async (slug: string) => {
      fetchText.mockResolvedValue(ok(JSON.stringify(aStory(slug)), '"e"'));
      await client.resolveStory(DAY, slug, null);
    };

    await open('un');
    await open('deux');
    // Re-opening « un » makes « deux » the least recently opened.
    await open('un');
    await open('trois');

    expect([...storyCache.entries.keys()].sort()).toEqual([
      keyOf('trois'),
      keyOf('un'),
    ]);
    expect(storyCache.order).toEqual([keyOf('un'), keyOf('trois')]);
  });
});
