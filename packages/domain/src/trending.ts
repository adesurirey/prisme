/**
 * The pure core of « Faits nouveaux » (ADR-0045, amending ADR-0029 and
 * ADR-0031): the read baseline, the write rule, eligibility and
 * retention. Shared by the web (localStorage) and the mobile app
 * (AsyncStorage); each client keeps its own storage wiring.
 *
 * A sighting is *opening* the Story. The baseline records the version of
 * the résumé read — its `summarizedAt` — not the clock, so reading a
 * stale cached copy after a fresher one cannot resurrect a badge.
 */

/** Baseline blob version. A client drops any blob of another version
 *  unread (POC rule: no migration). */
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
