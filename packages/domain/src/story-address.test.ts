import { describe, expect, it } from 'vitest';
import { storyAddress } from './story-address.ts';

describe('storyAddress (ADR-0017, ADR-0043, ADR-0044)', () => {
  const story = { storyDay: '2026-10-12', slug: 'un-sujet' };

  it('the page is /<storyDay>/<slug>/ — trailing slash, like the sitemap', () => {
    expect(storyAddress(story).page).toBe('/2026-10-12/un-sujet/');
  });

  it('the data is the Story file at /<storyDay>/<slug>.json', () => {
    expect(storyAddress(story).data).toBe('/2026-10-12/un-sujet.json');
  });

  it('the key is the bare <storyDay>/<slug> pair', () => {
    expect(storyAddress(story).key).toBe('2026-10-12/un-sujet');
  });

  it("the data is the page's sibling: same path, trailing slash swapped for .json", () => {
    for (const s of [
      story,
      { storyDay: '2027-01-01', slug: 'sujet-a1b2c3' },
      { storyDay: '2026-12-31', slug: 'sujet' },
    ]) {
      const { page, data } = storyAddress(s);
      expect(data).toBe(page.replace(/\/$/, '.json'));
    }
  });
});
