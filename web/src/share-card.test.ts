import { coverageLabel } from '@prisme/domain';
import { light } from '@prisme/tokens';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import {
  renderShareCard,
  type ShareCardInput,
  shareCardAlt,
  shareCardSvg,
  wrapTitle,
} from './share-card';

const LONG_TITLE =
  'Le gouvernement renonce à la taxe sur les résidences secondaires après une semaine de polémique et de négociations avec les maires des communes touristiques du littoral atlantique';

function input(
  title: string,
  counts = { gauche: 3, centre: 6, droite: 0 },
): ShareCardInput {
  return {
    title,
    overview: {
      counts,
      shares: { gauche: 0.2, centre: 0.8, droite: 0 },
      reporting: counts.gauche + counts.centre + counts.droite,
    },
    totalOutlets: 30,
  };
}

/** The title lines as the card draws them — the 700-weight texts. */
const titleLines = (svg: string) =>
  [...svg.matchAll(/<text[^>]*font-weight="700"[^>]*>([^<]*)<\/text>/g)].map(
    (m) => m[1],
  );

describe('wrapTitle', () => {
  it('keeps a short title on one line, uncut', () => {
    expect(wrapTitle('Séisme dans les Pyrénées')).toEqual([
      'Séisme dans les Pyrénées',
    ]);
  });

  it('caps a long title at four lines and ends the cut with an ellipsis', () => {
    const lines = wrapTitle(LONG_TITLE);
    expect(lines).toHaveLength(4);
    expect(lines[3]).toMatch(/[^\s,;:]…$/u);
    // The kept words are the title's own, in order.
    expect(LONG_TITLE.startsWith(lines.join(' ').replace(/…$/, ''))).toBe(true);
  });

  it('never breaks at a French no-break space', () => {
    const title =
      'Assemblée\u00a0: la motion de censure rejetée à douze voix près, le gouvernement sauvé\u202f?';
    for (const line of wrapTitle(title, 4, 500)) {
      expect(line).not.toMatch(/^[:?]/);
    }
  });

  it('breaks a word wider than a line instead of overflowing', () => {
    const lines = wrapTitle('A'.repeat(80), 4, 500);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join('').replace(/…$/, '')).toMatch(/^A+$/);
  });
});

describe('shareCardSvg', () => {
  it('draws the title, the Coverage legends and the media count', () => {
    const svg = shareCardSvg(input(LONG_TITLE));
    expect(titleLines(svg)).toEqual(wrapTitle(LONG_TITLE));
    // Every group gets its legend — a silent one included.
    expect(svg).toContain('>3 gauche<');
    expect(svg).toContain('>6 centre<');
    expect(svg).toContain('>0 droite<');
    expect(svg).toContain('>9 médias sur 30<');
    expect(svg).toContain('>leprisme.info<');
  });

  it('draws the Couverture reading: one bar segment per covered group, sized by Outlet count', () => {
    const svg = shareCardSvg(input('Un sujet'));
    const segments = [
      ...svg.matchAll(
        /<rect x="[^"]+" y="496" width="([^"]+)" height="20" fill="([^"]+)"\/>/g,
      ),
    ].map((m) => ({ width: Number(m[1]), fill: m[2] }));
    expect(segments.map((s) => s.fill)).toEqual([light.gauche, light.centre]);
    expect(segments[1].width / segments[0].width).toBeCloseTo(2, 1);
  });

  it('uses no color but the three Coverage group colors over monochrome', () => {
    const fills = new Set(
      [...shareCardSvg(input(LONG_TITLE)).matchAll(/fill="([^"]+)"/g)].map(
        (m) => m[1],
      ),
    );
    const allowed = [
      light.canvas,
      light.ink,
      light.muted,
      light.toggleTrack,
      light.gauche,
      light.centre,
      light.droite,
    ];
    for (const fill of fills) expect(allowed).toContain(fill);
  });

  it('embeds nothing from outside: no image, no link', () => {
    const svg = shareCardSvg(input(LONG_TITLE));
    expect(svg).not.toContain('<image');
    expect(svg).not.toContain('href');
    // The SVG namespace is the one URL — a name, never fetched.
    expect(svg.replace('xmlns="http://www.w3.org/2000/svg"', '')).not.toMatch(
      /https?:\/\//,
    );
  });

  it('escapes the title', () => {
    const svg = shareCardSvg(input('Fusion <Orange> & SFR : « oui »'));
    expect(titleLines(svg).join(' ')).toContain('&lt;Orange&gt; &amp; SFR');
  });
});

describe('renderShareCard', () => {
  it('rasterizes a 1200×630 PNG, even from a title full of markup characters', async () => {
    const png = await renderShareCard(
      input(`${LONG_TITLE} <b>&amp;</b> "quote" 'apostrophe'`),
    );
    const meta = await sharp(png).metadata();
    expect(meta.format).toBe('png');
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(630);
  });
});

describe('shareCardAlt', () => {
  it('says the title and the Coverage, as the Story page bar does', () => {
    const card = input('Un sujet');
    expect(shareCardAlt(card)).toBe(
      `« Un sujet » — ${coverageLabel(card.overview.counts, 9, 30)}`,
    );
  });
});
