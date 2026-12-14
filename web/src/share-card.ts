import type { StoryOverview } from '@prisme/domain';
import {
  coverageLabel,
  coverageOrder,
  coverageReading,
  frenchTypography,
  LEANING_LABELS,
  mediaCount,
} from '@prisme/domain';
import { light } from '@prisme/tokens';
import sharp from 'sharp';
// The navbar wordmark, the mark's single source (Base.astro inlines the
// same file; web/scripts/generate-og-image.ts rasterizes it too).
import wordmarkSvg from './assets/brand/prisme-wordmark-nav.svg?raw';

/**
 * The Share card (ADR-0046): the image a Story page declares to link
 * previews and search — og:image, twitter:image and the NewsArticle
 * JSON-LD image — so no platform ever copies an Outlet photo because of
 * Prisme. One 1200×630 PNG per Story page, rasterized at build time
 * beside it (`[date]/[slug].png.ts`, the per-Story artifact convention of
 * ADR-0044).
 *
 * Prisme's own data only: the Story title, its Coverage bar in the
 * Couverture reading with the three group legends, the wordmark and the
 * site name. No Outlet photo, logo, name or headline, and no color but
 * the three Coverage group colors (docs/brand.md, Visual identity).
 *
 * Like the brand card (generate-og-image.ts), the text is SVG <text> in
 * the system sans stack — no font files ship. The rasterizer measures
 * nothing, so the title is wrapped against Helvetica Bold widths with a
 * safety margin: a wider fallback font (CI's Liberation Sans is
 * metric-compatible; DejaVu Sans is not) still stays inside the card.
 */

/** Every Prisme card is 1200×630 — the brand card, the classement card
 *  and the Share cards: the large-image size every platform renders
 *  uncropped. */
export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

/** The system sans stack, as global.css declares it. */
const SANS = "-apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif";

const LAYOUT = {
  /** Left and right margin. */
  x: 72,
  /** Shared baseline of the wordmark and the site name. */
  headerBaseline: 108,
  wordmarkWidth: 232,
  siteNameSize: 30,
  title: {
    size: 60,
    /** Baseline-to-baseline step. */
    step: 72,
    firstBaseline: 216,
    maxLines: 4,
    /** The site's title tracking, -0.02em. */
    tracking: -0.02,
  },
  bar: { y: 496, height: 20, gap: 6 },
  legend: { baseline: 568, size: 30, dot: 10, itemGap: 44 },
} as const;

const CONTENT_WIDTH = CARD_WIDTH - 2 * LAYOUT.x;

/**
 * Helvetica Bold advance widths, in 1/1000 em (Adobe's AFM metrics,
 * which Arial and Liberation Sans share). Accented letters measure as
 * their base letter; anything unlisted as a wide default.
 */
// biome-ignore format: a metrics table reads best as a table
const BOLD_WIDTHS: Record<string, number> = {
  ' ': 278, '\u00a0': 278, '\u202f': 200, '!': 333, '"': 474, '#': 556,
  $: 556, '%': 889, '&': 722, "'": 238, '(': 333, ')': 333, '*': 389,
  '+': 584, ',': 278, '-': 333, '.': 278, '/': 278, ':': 333, ';': 333,
  '<': 584, '=': 584, '>': 584, '?': 611, '@': 975, '«': 556, '»': 556,
  '’': 278, '‘': 278, '“': 500, '”': 500, '–': 556, '—': 1000, '…': 1000,
  '€': 556, 'œ': 944, 'Œ': 1000, 'æ': 889, 'Æ': 1000, 'ç': 556, 'Ç': 722,
  A: 722, B: 722, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278,
  J: 556, K: 722, L: 611, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722,
  S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
  a: 556, b: 611, c: 556, d: 611, e: 556, f: 333, g: 611, h: 611, i: 278,
  j: 278, k: 556, l: 278, m: 889, n: 611, o: 611, p: 611, q: 611, r: 389,
  s: 556, t: 333, u: 611, v: 556, w: 778, x: 556, y: 556, z: 500,
};
const DIGIT_WIDTH = 556;
const DEFAULT_WIDTH = 667;
/** Headroom for a system font wider than Helvetica Bold. */
const SAFETY = 1.1;

function charWidth(char: string): number {
  if (char >= '0' && char <= '9') return DIGIT_WIDTH;
  const known = BOLD_WIDTHS[char];
  if (known !== undefined) return known;
  const base = char.normalize('NFD').replace(/\p{M}/gu, '');
  return BOLD_WIDTHS[base] ?? DEFAULT_WIDTH;
}

/** Estimated rendered width of a title line, in px. */
function titleWidth(text: string): number {
  const { size, tracking } = LAYOUT.title;
  const chars = [...text];
  const advance = chars.reduce((sum, c) => sum + charWidth(c), 0);
  return (advance / 1000 + tracking * chars.length) * size * SAFETY;
}

/** Splits a word wider than a line into line-sized pieces. */
function breakWord(word: string, maxWidth: number): string[] {
  const pieces: string[] = [];
  let piece = '';
  for (const char of word) {
    if (piece && titleWidth(piece + char) > maxWidth) {
      pieces.push(piece);
      piece = char;
    } else piece += char;
  }
  return piece ? [...pieces, piece] : pieces;
}

/**
 * The title as card lines: greedy word wrap on plain spaces only (a
 * French no-break space keeps « : » and « ? » on their word), capped at
 * `maxLines`; a cut title ends its last line with an ellipsis.
 */
export function wrapTitle(
  title: string,
  maxLines: number = LAYOUT.title.maxLines,
  maxWidth: number = CONTENT_WIDTH,
): string[] {
  const words = title
    .trim()
    .split(/[ \t\r\n]+/)
    .filter(Boolean)
    .flatMap((word) =>
      titleWidth(word) > maxWidth ? breakWord(word, maxWidth) : [word],
    );
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || titleWidth(candidate) <= maxWidth) current = candidate;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;

  // Cut: the last kept line drops words (or, for a single word,
  // characters) until it fits with its ellipsis, and never ends on a
  // space or a dangling punctuation mark.
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  const fits = (text: string) => titleWidth(`${text}…`) <= maxWidth;
  while (!fits(last) && last.includes(' '))
    last = last.slice(0, last.lastIndexOf(' '));
  while (!fits(last) && last.length > 1) last = [...last].slice(0, -1).join('');
  kept[maxLines - 1] = `${last.replace(/[\s,;:.\-–—]+$/u, '')}…`;
  return kept;
}

const escapeXml = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

/** What the card shows of a Story: its title and its Coverage. */
export interface ShareCardInput {
  title: string;
  overview: Pick<StoryOverview, 'counts' | 'shares' | 'reporting'>;
  /** Outlets in the config: the « sur N » of the media count. */
  totalOutlets: number;
}

/** The wordmark's path, recolored and placed at the header baseline. */
function wordmark(): string {
  const [minX, , width] = wordmarkSvg
    .match(/viewBox="([^"]+)"/)![1]
    .split(' ')
    .map(Number);
  const scale = LAYOUT.wordmarkWidth / width;
  const pathTag = wordmarkSvg
    .match(/<path[^>]*\/>/)![0]
    .replaceAll('currentColor', light.ink);
  // The viewBox starts left of 0: shift so the mark's box sits on the
  // margin, flush with the title.
  const x = LAYOUT.x - minX * scale;
  return `<g transform="translate(${x.toFixed(1)} ${LAYOUT.headerBaseline}) scale(${scale})">${pathTag}</g>`;
}

/** The Coverage bar, Couverture reading: one segment per covered group. */
function coverageBar({ counts, shares }: ShareCardInput['overview']): string {
  const { y, height, gap } = LAYOUT.bar;
  const { segments } = coverageReading(counts, shares, 'coverage');
  const room = CONTENT_WIDTH - gap * Math.max(0, segments.length - 1);
  let x: number = LAYOUT.x;
  const rects = segments.map(({ group, weight }) => {
    const width = room * weight;
    const rect = `<rect x="${x.toFixed(1)}" y="${y}" width="${width.toFixed(1)}" height="${height}" fill="${light[group]}"/>`;
    x += width + gap;
    return rect;
  });
  return `<clipPath id="bar"><rect x="${LAYOUT.x}" y="${y}" width="${CONTENT_WIDTH}" height="${height}" rx="${height / 2}"/></clipPath>
  <rect x="${LAYOUT.x}" y="${y}" width="${CONTENT_WIDTH}" height="${height}" rx="${height / 2}" fill="${light.toggleTrack}"/>
  <g clip-path="url(#bar)">${rects.join('')}</g>`;
}

/** The group legends — every group, a silent one included — and the
 *  media count on the right. */
function legends({
  overview: { counts, reporting },
  totalOutlets,
}: ShareCardInput): string {
  const { baseline, size, dot, itemGap } = LAYOUT.legend;
  let x: number = LAYOUT.x;
  const items = coverageOrder.map((group) => {
    const label = `${counts[group]} ${LEANING_LABELS[group].toLowerCase()}`;
    const item = `<circle cx="${x + dot}" cy="${baseline - size * 0.35}" r="${dot}" fill="${light[group]}"/>
  <text x="${x + 2 * dot + 12}" y="${baseline}" font-family="${SANS}" font-size="${size}" font-weight="600" fill="${light.ink}">${label}</text>`;
    // Measured with the bold metrics: wider than the 600 weight, safe.
    const labelWidth =
      ([...label].reduce((sum, c) => sum + charWidth(c), 0) / 1000) * size;
    x += 2 * dot + 12 + labelWidth + itemGap;
    return item;
  });
  const count = `${mediaCount(reporting)} sur ${totalOutlets}`;
  return `${items.join('\n  ')}
  <text x="${CARD_WIDTH - LAYOUT.x}" y="${baseline}" text-anchor="end" font-family="${SANS}" font-size="${size}" fill="${light.muted}">${count}</text>`;
}

/** The Share card as SVG — what `renderShareCard` rasterizes. */
export function shareCardSvg(input: ShareCardInput): string {
  const { size, step, firstBaseline, tracking } = LAYOUT.title;
  const title = wrapTitle(frenchTypography(input.title))
    .map(
      (line, i) =>
        `<text x="${LAYOUT.x}" y="${firstBaseline + i * step}" font-family="${SANS}" font-size="${size}" font-weight="700" letter-spacing="${tracking * size}" fill="${light.ink}">${escapeXml(line)}</text>`,
    )
    .join('\n  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}">
  <rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${light.canvas}"/>
  ${wordmark()}
  <text x="${CARD_WIDTH - LAYOUT.x}" y="${LAYOUT.headerBaseline}" text-anchor="end" font-family="${SANS}" font-size="${LAYOUT.siteNameSize}" font-weight="600" fill="${light.muted}">leprisme.info</text>
  ${title}
  ${coverageBar(input.overview)}
  ${legends(input)}
</svg>`;
}

/** The Share card as the PNG the Story page declares. */
export async function renderShareCard(
  input: ShareCardInput,
): Promise<Uint8Array<ArrayBuffer>> {
  // A palette PNG: the card is flat colors and anti-aliased text, so 256
  // undithered colors lose nothing visible and halve the file (~30 KB a
  // card instead of ~67 KB, ~2,300 cards per build). Lowest quantizing
  // effort: about the cost of a plain PNG (~30 ms a card).
  const png = await sharp(Buffer.from(shareCardSvg(input)))
    .png({ palette: true, effort: 1, dither: 0 })
    .toBuffer();
  return new Uint8Array(png);
}

/**
 * The card's alt text, for og:image:alt and twitter:image:alt: the title
 * and the Coverage said aloud — the same Coverage description as the
 * Story page's bar (`coverageLabel`).
 */
export function shareCardAlt({
  title,
  overview: { counts, reporting },
  totalOutlets,
}: ShareCardInput): string {
  return `« ${title} » — ${coverageLabel(counts, reporting, totalOutlets)}`;
}
