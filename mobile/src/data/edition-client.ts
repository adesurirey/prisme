/**
 * The app's single data seam (issue #179, ADR-0049): the Edition client.
 *
 * Until #266 moves it to the versioned API (ADR-0049), the app reads the
 * static site — `edition.json` + `outlets.json` published as-is at the
 * site root. This module owns the whole contract:
 * render the disk cache instantly, revalidate with `If-None-Match` in the
 * background (`304` keeps, `200` replaces), keep the last good artifact on
 * failure, and surface `builtAt` as the honesty stamp. The
 * contract is unversioned for now, so artifact changes stay additive
 * (ADR-0047): an installed app must keep reading what the site serves.
 *
 * Everything the stories carry — `articles`, summaries, `differences`, the
 * pipeline-computed `activity` bins (issue #186) — passes through untouched:
 * this layer does no binning and contains no timezone logic.
 *
 * The core is pure: HTTP and the disk come in as ports, so the semantics
 * are testable against fakes. The React Native wiring (fetch + the Expo
 * file system) lives in `runtime.ts`; screens reach it through
 * `useEdition`.
 */

import {
  type Edition,
  type Outlet,
  type Story,
  storyAddress,
} from '@prisme/domain';

import { ARTIFACT_BASE_URL } from './site';
import { findStory } from './story';

export { ARTIFACT_BASE_URL };

/** How many Stories the disk keeps, beyond the Edition pair: the
 *  least recently opened are evicted (issue #208). Median Story ≈ 8 KB. */
export const STORY_CACHE_LIMIT = 50;

/** One cached artifact: the last good body plus the ETag it arrived with. */
export interface CachedArtifact {
  etag: string | null;
  body: string;
}

/** The disk-cache port: last-good storage for one artifact. */
export interface ArtifactCache {
  read(): Promise<CachedArtifact | null>;
  write(artifact: CachedArtifact): Promise<void>;
}

/**
 * The disk-cache port for Stories opened by path (issue #208): one
 * last-good artifact per Story address key (`storyAddress(story).key`),
 * beside — never inside — the Edition pair. The recency order (least recently opened first) is
 * kept through the port too, so the eviction policy stays in the client.
 */
export interface StoryCache {
  read(key: string): Promise<CachedArtifact | null>;
  write(key: string, artifact: CachedArtifact): Promise<void>;
  remove(key: string): Promise<void>;
  readOrder(): Promise<string[]>;
  writeOrder(keys: string[]): Promise<void>;
}

/** What one conditional GET concluded. */
export interface FetchResponse {
  status: number;
  etag: string | null;
  body: string | null;
}

/**
 * The HTTP port. `etag` is the cached artifact's ETag, sent as
 * `If-None-Match`; `null` means fetch unconditionally. Network failures
 * reject — the client treats that as keep-the-last-good.
 */
export type FetchText = (
  url: string,
  etag: string | null,
) => Promise<FetchResponse>;

/** The Edition plus its Outlets — one artifact, fetched and cached as a pair. */
export interface EditionSnapshot {
  edition: Edition;
  outlets: Outlet[];
  /** `edition.builtAt`, surfaced for the « mis à jour » stamp. */
  builtAt: string;
}

/** What one revalidation round concluded. */
export type Revalidation =
  /** A `200` replaced at least one artifact — re-render. */
  | { kind: 'fresh'; snapshot: EditionSnapshot }
  /** Every conditional GET answered `304` — what is rendered is current. */
  | { kind: 'unchanged'; snapshot: EditionSnapshot }
  /** A fetch failed and the last good artifact stays — its builtAt is the
   *  honest « mis à jour » stamp. */
  | { kind: 'kept'; snapshot: EditionSnapshot; error: unknown }
  /** Nothing to render: no pair was cached and none arrived. Whatever `200`
   *  did land is cached, so the next round recovers from it. */
  | { kind: 'unavailable'; error: unknown };

/** What opening a Story by its path concluded (issue #208). */
export type StoryResolution =
  /** The Story: the Edition's copy, the cache's, or a fresh fetch. */
  | { kind: 'found'; story: Story }
  /** The site answered `404`: it no longer publishes this path. */
  | { kind: 'gone' }
  /** A network or server failure with nothing cached to show. */
  | { kind: 'unavailable'; error: unknown };

export interface EditionClient {
  /** The disk cache rendered instantly on open, before any network. */
  readCache(): Promise<EditionSnapshot | null>;
  /**
   * Fetch both artifacts, conditionally on the cached ETags. Concurrent
   * calls share one round; `{ force: true }` (pull-to-refresh) starts a
   * fresh one regardless.
   */
  revalidate(options?: { force?: boolean }): Promise<Revalidation>;
  /** The Story's disk copy, instantly — no network, no recency change. */
  readStoryCache(storyDay: string, slug: string): Promise<Story | null>;
  /**
   * Open a Story by its web path. The Edition's copy when `snapshot`
   * carries it — no request. Otherwise the Story's own artifact, fetched
   * conditionally on the cached ETag: `304` keeps the cache, `200`
   * replaces it, `404` drops it (`gone`), a failure keeps the last good
   * copy or reports `unavailable`.
   */
  resolveStory(
    storyDay: string,
    slug: string,
    snapshot: EditionSnapshot | null,
  ): Promise<StoryResolution>;
}

/** What one artifact's round produced: its current body, or nothing. */
interface ArtifactOutcome {
  body: string | null;
  /** True when a `200` replaced the cache this round. */
  fresh: boolean;
  /** The failure, when the round ended on the last good body (or none). */
  error: unknown | null;
}

/** Parse the pair into a snapshot — throws on a malformed body. */
function buildSnapshot(
  editionBody: string,
  outletsBody: string,
): EditionSnapshot {
  const edition = JSON.parse(editionBody) as Edition;
  const outlets = JSON.parse(outletsBody) as Outlet[];
  return { edition, outlets, builtAt: edition.builtAt };
}

/** A path segment safe to put in a URL and a file name — a day or a slug. */
const PATH_SEGMENT = /^[A-Za-z0-9-]+$/;

/** Parse a Story body for the path it was fetched at; null when it is
 *  not a Story of that path — a malformed body is never rendered. */
function parseStory(body: string, storyDay: string, slug: string) {
  try {
    const raw: unknown = JSON.parse(body);
    if (typeof raw !== 'object' || raw == null) return null;
    const story = raw as Partial<Story>;
    if (
      story.storyDay !== storyDay ||
      story.slug !== slug ||
      typeof story.id !== 'string' ||
      typeof story.title !== 'string' ||
      !Array.isArray(story.articles)
    ) {
      return null;
    }
    return story as Story;
  } catch {
    return null;
  }
}

export function createEditionClient(ports: {
  baseUrl?: string;
  fetchText: FetchText;
  caches: { edition: ArtifactCache; outlets: ArtifactCache };
  storyCache: StoryCache;
  storyCacheLimit?: number;
}): EditionClient {
  const baseUrl = ports.baseUrl ?? ARTIFACT_BASE_URL;
  const { caches, storyCache } = ports;
  const storyLimit = ports.storyCacheLimit ?? STORY_CACHE_LIMIT;

  async function safeRead(
    cache: ArtifactCache,
  ): Promise<CachedArtifact | null> {
    try {
      return await cache.read();
    } catch {
      return null;
    }
  }

  /** One artifact's round: conditional GET, `304` keeps, `200` replaces. */
  async function revalidateArtifact(
    name: 'edition' | 'outlets',
  ): Promise<ArtifactOutcome> {
    const cache = caches[name];
    const cached = await safeRead(cache);
    try {
      const response = await ports.fetchText(
        `${baseUrl}/${name}.json`,
        cached?.etag ?? null,
      );
      if (response.status === 304 && cached != null) {
        return { body: cached.body, fresh: false, error: null };
      }
      if (response.status === 200 && response.body != null) {
        JSON.parse(response.body); // a malformed body is a failure, not a render
        const artifact: CachedArtifact = {
          etag: response.etag,
          body: response.body,
        };
        await cache.write(artifact);
        return { body: artifact.body, fresh: true, error: null };
      }
      throw new Error(`unexpected ${name}.json status ${response.status}`);
    } catch (error) {
      // Keep the last good body — or report that there is none.
      return { body: cached?.body ?? null, fresh: false, error };
    }
  }

  let inflight: Promise<Revalidation> | null = null;

  async function run(): Promise<Revalidation> {
    const [edition, outlets] = await Promise.all([
      revalidateArtifact('edition'),
      revalidateArtifact('outlets'),
    ]);
    if (edition.body == null || outlets.body == null) {
      return {
        kind: 'unavailable',
        error: edition.error ?? outlets.error,
      };
    }
    try {
      const snapshot = buildSnapshot(edition.body, outlets.body);
      if (edition.fresh || outlets.fresh) return { kind: 'fresh', snapshot };
      const error = edition.error ?? outlets.error;
      if (error != null) return { kind: 'kept', snapshot, error };
      return { kind: 'unchanged', snapshot };
    } catch (error) {
      // A fetched body that does not parse: keep the previous render.
      const snapshot = await tryReadCache();
      if (snapshot == null) return { kind: 'unavailable', error };
      return { kind: 'kept', snapshot, error };
    }
  }

  async function tryReadCache(): Promise<EditionSnapshot | null> {
    const [edition, outlets] = await Promise.all([
      safeRead(caches.edition),
      safeRead(caches.outlets),
    ]);
    if (edition == null || outlets == null) return null;
    try {
      return buildSnapshot(edition.body, outlets.body);
    } catch {
      return null;
    }
  }

  // The recency order is one read-modify-write: serialise it so two
  // Stories opened at once never lose each other's entry.
  let orderQueue: Promise<unknown> = Promise.resolve();
  function updateOrder(change: (order: string[]) => string[]): Promise<void> {
    const next = orderQueue.then(async () => {
      let order: string[] = [];
      try {
        order = await storyCache.readOrder();
      } catch {
        // An unreadable index starts afresh.
      }
      const updated = change(order);
      const evicted = updated.slice(
        0,
        Math.max(0, updated.length - storyLimit),
      );
      await Promise.all(evicted.map((key) => storyCache.remove(key)));
      await storyCache.writeOrder(updated.slice(evicted.length));
    });
    orderQueue = next.catch(() => undefined);
    return next.catch(() => undefined); // bookkeeping never fails an open
  }

  /** Mark a Story as just opened; evict past the cap. */
  const touchStory = (key: string) =>
    updateOrder((order) => [...order.filter((k) => k !== key), key]);

  async function readStoryCache(
    storyDay: string,
    slug: string,
  ): Promise<Story | null> {
    if (!PATH_SEGMENT.test(storyDay) || !PATH_SEGMENT.test(slug)) return null;
    try {
      const cached = await storyCache.read(
        storyAddress({ storyDay, slug }).key,
      );
      return cached == null ? null : parseStory(cached.body, storyDay, slug);
    } catch {
      return null;
    }
  }

  async function resolveStory(
    storyDay: string,
    slug: string,
    snapshot: EditionSnapshot | null,
  ): Promise<StoryResolution> {
    if (snapshot != null) {
      const story = findStory(storyDay, slug, snapshot.edition);
      if (story != null) return { kind: 'found', story };
    }
    // Nothing that is not a plain day and slug is ever requested or
    // written to disk: such a path cannot be a published Story.
    if (!PATH_SEGMENT.test(storyDay) || !PATH_SEGMENT.test(slug)) {
      return { kind: 'gone' };
    }
    const { key, data } = storyAddress({ storyDay, slug });
    let cached: CachedArtifact | null = null;
    try {
      cached = await storyCache.read(key);
    } catch {
      // An unreadable cache is an empty one.
    }
    const cachedStory =
      cached == null ? null : parseStory(cached.body, storyDay, slug);
    const lastGood = async (error: unknown): Promise<StoryResolution> => {
      if (cachedStory == null) return { kind: 'unavailable', error };
      await touchStory(key);
      return { kind: 'found', story: cachedStory };
    };

    let response: FetchResponse;
    try {
      response = await ports.fetchText(
        `${baseUrl}${data}`,
        cachedStory != null ? (cached?.etag ?? null) : null,
      );
    } catch (error) {
      return lastGood(error);
    }

    if (response.status === 304 && cachedStory != null) {
      await touchStory(key);
      return { kind: 'found', story: cachedStory };
    }
    if (response.status === 200 && response.body != null) {
      const story = parseStory(response.body, storyDay, slug);
      if (story == null) return lastGood(new Error(`malformed ${key}.json`));
      try {
        await storyCache.write(key, {
          etag: response.etag,
          body: response.body,
        });
      } catch {
        // Not cached this time: the Story still renders.
      }
      await touchStory(key);
      return { kind: 'found', story };
    }
    if (response.status === 404) {
      // The site is the source of truth for what is published.
      try {
        await storyCache.remove(key);
      } catch {
        // Dropped from the index below regardless.
      }
      await updateOrder((order) => order.filter((k) => k !== key));
      return { kind: 'gone' };
    }
    return lastGood(
      new Error(`unexpected ${key}.json status ${response.status}`),
    );
  }

  return {
    readCache: tryReadCache,
    readStoryCache,
    resolveStory,

    revalidate(options?: { force?: boolean }): Promise<Revalidation> {
      if (inflight != null && options?.force !== true) return inflight;
      const round = run().finally(() => {
        if (inflight === round) inflight = null;
      });
      inflight = round;
      return round;
    },
  };
}
