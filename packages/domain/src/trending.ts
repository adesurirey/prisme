/**
 * The pure core of « Faits nouveaux » (ADR-0045, amending ADR-0029 and
 * ADR-0031): the read baseline, the write rule, eligibility and
 * retention, and the stored blob's key and format. Shared by the web
 * (localStorage) and the mobile app (AsyncStorage); each client keeps
 * only its storage I/O.
 *
 * A sighting is *opening* the Story. The baseline records the version of
 * the résumé read — its `summarizedAt` — not the clock, so reading a
 * stale cached copy after a fresher one cannot resurrect a badge.
 */

import type { Story } from './index.ts';

/** The storage key of the baseline blob, the same on both clients. The
 *  name predates the read rule (ADR-0029): the version bump drops the old
 *  blob, and the first read overwrites it in place. */
export const READ_BASELINE_KEY = 'prisme.seenStories';

/** Baseline blob version. A client drops any blob of another version
 *  unread: client-local storage with no server copy, so a drop loses nothing
 *  the Archive holds (ADR-0047). */
export const BASELINE_VERSION = 4;

/**
 * Retention horizon: entries whose `readAt` is older than this are pruned
 * on write. A bound on storage growth, never an eligibility rule
 * (ADR-0031, ADR-0045).
 */
export const READ_RETENTION_MS = 7 * 24 * 3_600_000;

export interface ReadEntry {
  /** `summarizedAt` (epoch ms) of the Story as rendered when read; null
   *  when it had none. Never moves backwards. */
  readSummarizedAt: number | null;
  /** When the Story was last opened (epoch ms). */
  readAt: number;
}

export interface ReadBaseline {
  version: typeof BASELINE_VERSION;
  stories: Record<string, ReadEntry>;
}

/**
 * The stored blob as a baseline. Absent, unparseable, of another version
 * or of the wrong shape: no baseline — dropped unread (client-local
 * storage, nothing server-side to migrate; ADR-0047).
 */
export function parseBaseline(raw: string | null): ReadBaseline | null {
  if (raw == null) return null;
  try {
    const blob = JSON.parse(raw) as ReadBaseline | null;
    if (blob?.version !== BASELINE_VERSION) return null;
    if (typeof blob.stories !== 'object' || blob.stories == null) return null;
    return blob;
  } catch {
    return null;
  }
}

/** The baseline as the blob stored under READ_BASELINE_KEY. */
export function serializeBaseline(baseline: ReadBaseline): string {
  return JSON.stringify(baseline);
}

/** null counts as older than any number. */
function latest(a: number | null, b: number | null): number | null {
  if (a == null) return b;
  if (b == null) return a;
  return Math.max(a, b);
}

/**
 * Record that the reader opened Story `id` as rendered with
 * `summarizedAt`, at `now`. The version read is `max(stored, read)`,
 * `readAt` is `now`. Returns a new baseline.
 */
export function recordRead(
  baseline: ReadBaseline | null,
  id: string,
  summarizedAt: number | null,
  now: number,
): ReadBaseline {
  const stories: Record<string, ReadEntry> = {};
  for (const [storyId, entry] of Object.entries(baseline?.stories ?? {})) {
    if (now - entry.readAt <= READ_RETENTION_MS) stories[storyId] = entry;
  }
  stories[id] = {
    readSummarizedAt: latest(
      stories[id]?.readSummarizedAt ?? null,
      summarizedAt,
    ),
    readAt: now,
  };
  return { version: BASELINE_VERSION, stories };
}

/** A Story as listed: its id and `summarizedAt` as epoch ms (null when
 *  it has none). */
export interface TrendingStory {
  id: string;
  summarizedAt: number | null;
}

/**
 * A `summarizedAt` ISO string as epoch ms. Missing or empty (every Story
 * not re-summarized since ADR-0031) or malformed: null, which never
 * badges — a NaN must read as "no pass", never as a badge.
 */
export function parseSummarizedAt(
  value: string | null | undefined,
): number | null {
  if (value == null || value === '') return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

/** A Story, or a card's data attributes, as the badge rule sees it. */
export function trendingStory(
  story: Pick<Story, 'id' | 'summarizedAt'>,
): TrendingStory {
  return { id: story.id, summarizedAt: parseSummarizedAt(story.summarizedAt) };
}

/**
 * Ids of the Stories to badge « Faits nouveaux », in list order: the
 * Story has a `summarizedAt` and the reader has an entry whose
 * `readSummarizedAt` is null or earlier. No entry, no badge. Uncapped.
 */
export function trendingIds(
  stories: readonly TrendingStory[],
  baseline: ReadBaseline | null,
): string[] {
  return stories.flatMap(({ id, summarizedAt }) => {
    if (summarizedAt == null) return [];
    const entry = baseline?.stories[id];
    if (entry == null) return [];
    const { readSummarizedAt } = entry;
    return readSummarizedAt == null || readSummarizedAt < summarizedAt
      ? [id]
      : [];
  });
}
