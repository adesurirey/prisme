// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { refreshStoryAges } from './story-age-dom';

const NOW = Date.parse('2026-11-10T12:00:00Z');

describe('refreshStoryAges', () => {
  it('rewrites a stale build-time label from its datetime', () => {
    document.body.innerHTML =
      '<time data-story-age datetime="2026-11-10T09:00:00Z">5 min</time>';
    refreshStoryAges(document, NOW);
    expect(document.querySelector('time')?.textContent).toBe('3h');
  });

  it('spells the age out for the long variant', () => {
    document.body.innerHTML =
      '<time data-story-age="long" datetime="2026-11-10T09:00:00Z">il y a 5 minutes</time>';
    refreshStoryAges(document, NOW);
    expect(document.querySelector('time')?.textContent).toBe('il y a 3 heures');
  });

  it('leaves a label alone when its datetime does not parse', () => {
    document.body.innerHTML = '<time data-story-age datetime="oops">1h</time>';
    refreshStoryAges(document, NOW);
    expect(document.querySelector('time')?.textContent).toBe('1h');
  });
});
