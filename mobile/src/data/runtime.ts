/**
 * The React Native wiring of the Edition client: `fetch` for HTTP, the
 * Expo file system for the last-good disk cache, and the singleton every
 * screen shares through `useEdition`. The contract semantics live in
 * `edition-client.ts`; only the ports are implemented here.
 */

import { Directory, File, Paths } from 'expo-file-system';

import {
  ARTIFACT_BASE_URL,
  type ArtifactCache,
  createEditionClient,
  type FetchResponse,
  type FetchText,
  type StoryCache,
} from './edition-client';

/** Where the last-good artifacts live. Documents, not cache: the OS may
 *  evict cache storage, and the offline Edition is the product promise. */
export const ARTIFACT_CACHE_DIR = 'prisme-edition';

/** The cache directory, as one `Directory` — exposed for tests that seed
 *  the offline fixture through the same files the client reads. */
export function editionCacheDirectory(): Directory {
  return new Directory(Paths.document, ARTIFACT_CACHE_DIR);
}

/**
 * One artifact on disk: the raw body at `<name>.json`, its ETag in a
 * `<name>.json.etag` sidecar (absent when the server sent none — the next
 * fetch is then simply unconditional).
 */
export function createDiskArtifactCache(
  directory: Directory,
  name: string,
): ArtifactCache {
  const bodyFile = new File(directory, `${name}.json`);
  const etagFile = new File(directory, `${name}.json.etag`);

  return {
    async read() {
      if (!bodyFile.exists) return null;
      return {
        body: await bodyFile.text(),
        etag: etagFile.exists ? await etagFile.text() : null,
      };
    },

    async write(artifact) {
      directory.create({ intermediates: true, idempotent: true });
      await bodyFile.write(artifact.body);
      if (artifact.etag == null) {
        if (etagFile.exists) etagFile.delete();
        return;
      }
      await etagFile.write(artifact.etag);
    },
  };
}

/** Where Stories opened by path are kept (issue #208): a directory of
 *  their own, so the bounded Story cache never touches the Edition pair. */
export const STORY_CACHE_DIR = 'prisme-stories';

/** The Story cache directory, as one `Directory`. */
export function storyCacheDirectory(): Directory {
  return new Directory(Paths.document, STORY_CACHE_DIR);
}

const ORDER_FILE = 'order.json';

/** A `<storyDay>/<slug>` key as a flat file name (the client only ever
 *  hands over plain days and slugs — letters, digits, dashes). */
const storyFileName = (key: string) => `${key.replace('/', '--')}.json`;

/**
 * Stories on disk: one body file per key with an ETag sidecar, plus the
 * recency order in `order.json`. Eviction policy lives in the client; this
 * is storage only.
 */
export function createDiskStoryCache(directory: Directory): StoryCache {
  const ensure = () =>
    directory.create({ intermediates: true, idempotent: true });

  return {
    async read(key) {
      const body = new File(directory, storyFileName(key));
      if (!body.exists) return null;
      const etag = new File(directory, `${storyFileName(key)}.etag`);
      return {
        body: await body.text(),
        etag: etag.exists ? await etag.text() : null,
      };
    },

    async write(key, artifact) {
      ensure();
      await new File(directory, storyFileName(key)).write(artifact.body);
      const etag = new File(directory, `${storyFileName(key)}.etag`);
      if (artifact.etag == null) {
        if (etag.exists) etag.delete();
        return;
      }
      await etag.write(artifact.etag);
    },

    async remove(key) {
      for (const name of [storyFileName(key), `${storyFileName(key)}.etag`]) {
        const file = new File(directory, name);
        if (file.exists) file.delete();
      }
    },

    async readOrder() {
      const file = new File(directory, ORDER_FILE);
      if (!file.exists) return [];
      const order: unknown = JSON.parse(await file.text());
      return Array.isArray(order)
        ? order.filter((key): key is string => typeof key === 'string')
        : [];
    },

    async writeOrder(keys) {
      ensure();
      await new File(directory, ORDER_FILE).write(JSON.stringify(keys));
    },
  };
}

/** The conditional-GET port over React Native's `fetch`. */
export const rnFetchText: FetchText = async (url, etag) => {
  const response = await fetch(url, {
    headers: etag != null ? { 'If-None-Match': etag } : {},
  });
  const result: FetchResponse = {
    status: response.status,
    etag: response.headers.get('etag'),
    body: response.status === 200 ? await response.text() : null,
  };
  return result;
};

/** The one Edition client the app uses (ADR-0049: the single data seam). */
export const editionClient = createEditionClient({
  baseUrl: ARTIFACT_BASE_URL,
  fetchText: rnFetchText,
  caches: {
    edition: createDiskArtifactCache(editionCacheDirectory(), 'edition'),
    outlets: createDiskArtifactCache(editionCacheDirectory(), 'outlets'),
  },
  storyCache: createDiskStoryCache(storyCacheDirectory()),
});
