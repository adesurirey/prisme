import { describe, expect, it } from 'vitest';
import { storyAddress } from './story-address.ts';

describe('storyAddress (ADR-0027, ADR-0043, ADR-0044, ADR-0046)', () => {
  const story = { storyDay: '2026-10-12', slug: 'un-sujet' };

  it('the page is /<storyDay>/<slug>/ — trailing slash, like the sitemap', () => {
    expect(storyAddress(story).page).toBe('/2026-10-12/un-sujet/');
  });

  it('the data is the Story file at /<storyDay>/<slug>.json', () => {
    expect(storyAddress(story).data).toBe('/2026-10-12/un-sujet.json');
  });

  it('the card is the Share card at /<storyDay>/<slug>.png (ADR-0046)', () => {
    expect(storyAddress(story).card).toBe('/2026-10-12/un-sujet.png');
  });

  it('the key is the bare <storyDay>/<slug> pair', () => {
    expect(storyAddress(story).key).toBe('2026-10-12/un-sujet');
  });

  it("the data and the card are the page's siblings: same path, trailing slash swapped for the extension", () => {
    for (const s of [
      story,
      { storyDay: '2027-01-01', slug: 'sujet-a1b2c3' },
      { storyDay: '2026-12-31', slug: 'sujet' },
    ]) {
      const { page, data, card } = storyAddress(s);
      expect(data).toBe(page.replace(/\/$/, '.json'));
      expect(card).toBe(page.replace(/\/$/, '.png'));
    }
  });
});
