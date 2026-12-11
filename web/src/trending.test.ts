// @vitest-environment jsdom
import {
  BASELINE_VERSION,
  READ_BASELINE_KEY,
  type ReadBaseline,
} from '@prisme/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { recordStoryRead, renderTrending } from './trending';

/**
 * The web's « Faits nouveaux » wiring (ADR-0045): the Story page writes
 * the read into localStorage, the list pages badge the cards from it.
 * The rule itself is @prisme/domain's; these cover the DOM and storage
 * side through its two entry points.
 */

const T1 = '2026-12-11T10:00:00.000Z';
const T2 = '2026-12-11T12:00:00.000Z';

function card(id: string, summarizedAt: string): string {
  return `<article data-story-id="${id}" data-summarized-at="${summarizedAt}"><p data-trending-slot></p></article>`;
}

function stored(): ReadBaseline {
  return JSON.parse(localStorage.getItem(READ_BASELINE_KEY)!);
}

function badged(): string[] {
  return [...document.querySelectorAll<HTMLElement>('[data-story-id]')]
    .filter((el) => el.querySelector('[data-trending-badge]') != null)
    .map((el) => el.dataset.storyId!);
}

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
});

describe('recordStoryRead', () => {
  it('records the Story page read with its summarizedAt', () => {
    document.body.innerHTML = card('a', T1);
    recordStoryRead(document, localStorage, new Date(T2));
    expect(stored()).toEqual({
      version: BASELINE_VERSION,
      stories: {
        a: { readSummarizedAt: Date.parse(T1), readAt: Date.parse(T2) },
      },
    });
  });

  it('records a Story never summarized as read with no version', () => {
    document.body.innerHTML = card('a', '');
    recordStoryRead(document, localStorage, new Date(T2));
    expect(stored().stories.a.readSummarizedAt).toBeNull();
  });

  it('writes over a corrupt blob instead of failing', () => {
    localStorage.setItem(READ_BASELINE_KEY, '{not json');
    document.body.innerHTML = card('a', T1);
    recordStoryRead(document, localStorage, new Date(T2));
    expect(Object.keys(stored().stories)).toEqual(['a']);
  });
});

describe('renderTrending', () => {
  it('badges only the read Stories re-summarized since', () => {
    document.body.innerHTML = card('a', T1);
    recordStoryRead(document, localStorage, new Date(T1));
    document.body.innerHTML = [
      card('a', T2),
      card('b', T2),
      card('c', ''),
    ].join('');

    renderTrending(document, localStorage);
    expect(badged()).toEqual(['a']);
  });

  it('is idempotent: a second render lays no second badge', () => {
    document.body.innerHTML = card('a', T1);
    recordStoryRead(document, localStorage, new Date(T1));
    document.body.innerHTML = card('a', T2);

    renderTrending(document, localStorage);
    renderTrending(document, localStorage);
    expect(document.querySelectorAll('[data-trending-badge]')).toHaveLength(1);
  });

  it('badges nothing from a blob of another version', () => {
    localStorage.setItem(
      READ_BASELINE_KEY,
      JSON.stringify({
        version: BASELINE_VERSION - 1,
        stories: { a: { readSummarizedAt: null, readAt: Date.now() } },
      }),
    );
    document.body.innerHTML = card('a', T2);

    renderTrending(document, localStorage);
    expect(badged()).toEqual([]);
  });
});
