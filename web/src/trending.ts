/**
 * « Faits nouveaux » web wiring (ADR-0045, amending ADR-0029 and
 * ADR-0031): the pure core — baseline, write rule, eligibility,
 * retention, the stored blob's key and format — lives in
 * `@prisme/domain` (trending.ts), shared with the app. This file is the
 * localStorage and DOM side.
 *
 * - The Story page records a read: any arrival (card, hero, deep link,
 *   shared link, another Story's link) writes the Story's id and the
 *   `summarizedAt` of the Story as rendered (recordStoryRead).
 * - List pages only read the baseline, never write it. The badges are a
 *   pure function of the page's cards and the baseline: computed on load
 *   and again on `pageshow`, so a back navigation restored from the
 *   bfcache drops the badge of the Story just read (installTrending).
 *
 * The prerendered HTML carries each card's story id and summarizedAt as
 * data attributes; the Story page carries the same two on its article.
 */
import {
  parseBaseline,
  READ_BASELINE_KEY,
  type ReadBaseline,
  recordRead,
  serializeBaseline,
  trendingIds,
  trendingStory,
} from '@prisme/domain';

export function readBaseline(storage: Storage): ReadBaseline | null {
  try {
    return parseBaseline(storage.getItem(READ_BASELINE_KEY));
  } catch {
    // Storage disabled: no baseline, no badge.
    return null;
  }
}

export function writeBaseline(storage: Storage, blob: ReadBaseline): void {
  try {
    storage.setItem(READ_BASELINE_KEY, serializeBaseline(blob));
  } catch {
    // Private mode or full quota: the badge silently degrades to nothing.
  }
}

/** The per-reader badge: sarcelle (ADR-0014) means one thing — "its
 *  résumé was rewritten since you read it". The meta line's own span
 *  carries a -1px optical nudge (CoverageMeta) — the badge takes the
 *  same one, or it reads a pixel low next to "x articles". */
function trendingBadge(doc: Document): HTMLElement {
  const span = doc.createElement('span');
  span.dataset.trendingBadge = '';
  span.className = 'inline-flex items-center gap-1.5 font-medium text-trending';
  span.title = 'Résumé mis à jour depuis votre lecture';
  span.textContent = 'Faits nouveaux';
  const dot = doc.createElement('span');
  dot.setAttribute('aria-hidden', 'true');
  dot.className = 'inline-block size-1.5 rounded-full bg-current';
  span.prepend(dot);
  return span;
}

/**
 * Story page: record that the reader opened this Story, with the
 * `summarizedAt` of the Story as rendered (null when it has none). A
 * no-op on a page without the Story article.
 */
export function recordStoryRead(
  doc: Document = document,
  storage: Storage = localStorage,
  now: Date = new Date(),
): void {
  const el = doc.querySelector<HTMLElement>('[data-story-id]');
  const id = el?.dataset.storyId;
  if (el == null || id == null) return;
  const { summarizedAt } = trendingStory({
    id,
    summarizedAt: el.dataset.summarizedAt,
  });
  writeBaseline(
    storage,
    recordRead(readBaseline(storage), id, summarizedAt, now.getTime()),
  );
}

/**
 * List pages: show « Faits nouveaux » on the cards whose Story the reader
 * opened and whose résumé was rewritten since. Read only — a list page
 * never writes the baseline. Idempotent: it clears the badges it finds
 * before laying the current ones, so a bfcache restore can call it again.
 */
export function renderTrending(
  doc: Document = document,
  storage: Storage = localStorage,
): void {
  for (const badge of doc.querySelectorAll('[data-trending-badge]')) {
    badge.remove();
  }
  const cards = doc.querySelectorAll<HTMLElement>('[data-story-id]');
  // The cards carry data-summarized-at as '' when the Story has none.
  const stories = [...cards].map((el) =>
    trendingStory({
      id: el.dataset.storyId!,
      summarizedAt: el.dataset.summarizedAt,
    }),
  );
  const trending = new Set(trendingIds(stories, readBaseline(storage)));
  for (const el of cards) {
    if (!trending.has(el.dataset.storyId!)) continue;
    // The badge lands in the slot on top of the card
    // (StoryCard's data-trending-slot); fall back to the card root.
    (el.querySelector('[data-trending-slot]') ?? el).append(trendingBadge(doc));
  }
}

/** Render on load, and again when the page is restored from the
 *  back/forward cache (same pattern as story-age-dom). */
export function installTrending(
  doc: Document = document,
  win: Window = window,
  storage: Storage = localStorage,
): void {
  renderTrending(doc, storage);
  win.addEventListener('pageshow', (event) => {
    if (event.persisted) renderTrending(doc, storage);
  });
}
