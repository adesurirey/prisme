/**
 * The per-reader badge page wiring (ADR-0029, ADR-0031, ADR-0045): one
 * code path for every sort page that carries it — the home (Brûlant),
 * « Nouveau » and « Top » (pages without it stay badge-free). Pages ship
 * a one-line module script calling installTrendingPage(); the cards
 * themselves carry data-story-id/data-summarized-at (StoryCard,
 * StoryHero) and trending.ts decides. Lists only read the baseline; the
 * Story page writes it (recordStoryRead).
 */
import {
  BASELINE_VERSION,
  READ_BASELINE_KEY,
  type ReadBaseline,
  serializeBaseline,
} from '@prisme/domain';
import { installTrending } from './trending';

export function installTrendingPage(): void {
  // DEV-only mock: ?mock-trending seeds a fake baseline so the per-reader
  // signal (StoryCard / StoryHero slot) can be demoed without having
  // opened any Story: every card's Story is marked read an hour ago,
  // every Story but the last three carries a re-summarization half an
  // hour after that read (→ « faits nouveaux »); those three were last
  // re-summarized before it (no badge).
  if (import.meta.env.DEV && location.search.includes('mock-trending')) {
    const cards = [
      ...document.querySelectorAll<HTMLElement>('[data-story-id]'),
    ];
    const blob: ReadBaseline = { version: BASELINE_VERSION, stories: {} };
    const UNCHANGED_COUNT = 3;
    const readAt = Date.now() - 3_600_000;
    cards.forEach((el, i) => {
      const id = el.dataset.storyId;
      if (id == null) return;
      blob.stories[id] = { readSummarizedAt: readAt, readAt };
      el.dataset.summarizedAt = new Date(
        i < cards.length - UNCHANGED_COUNT
          ? readAt + 1_800_000
          : readAt - 3_600_000,
      ).toISOString();
    });
    localStorage.setItem(READ_BASELINE_KEY, serializeBaseline(blob));
  }

  installTrending();
}
