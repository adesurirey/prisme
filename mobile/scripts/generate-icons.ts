/// <reference types="node" />
/**
 * Generator for every app icon and splash asset (issue #232), committed
 * under mobile/assets/. Like web/scripts/generate-icons.ts, it derives
 * everything from the brand's single sources in web/src/assets/brand/ —
 * the mark (prisme-mark.svg) for the icons, the wordmark
 * (prisme-wordmark-nav.svg) for the splash — and never from a
 * hand-exported PNG. Run it whenever either source or the canvas/ink
 * tokens change, then
 * rebuild the native app (icons and splash are native, not JS):
 *
 *   pnpm --filter @prisme/mobile generate:icons
 *
 * Prisme has no brand color (docs/brand.md): every asset is the
 * monochrome mark on the canvas/ink tokens, and follows the system
 * scheme wherever the platform lets it.
 *
 * - prisme.icon — the iOS Icon Composer document (iOS 26+). One layer,
 *   the mark; field and glyph colors carry a dark specialization, so the
 *   home-screen icon is ink-on-canvas in light mode and flips in dark
 *   mode, and the glyph turns white when tinted (iOS tints that from
 *   luminance; the clear variants follow from it).
 * - images/icon.png — the 1024² opaque fallback (Expo's top-level icon),
 *   the light treatment.
 * - images/android-icon-{foreground,monochrome}.png — the adaptive
 *   icon's layers, the mark inside the 66dp safe circle of the 108dp
 *   canvas (the background is app.json's canvas color). The monochrome
 *   layer is what Android 13+ tints for themed icons.
 * - images/splash-icon{,-dark}.png — the splash wordmark, ink on
 *   transparent, one per scheme (app.json pairs them with the canvas
 *   colors). The icon the reader just tapped already shows the P; the
 *   splash is where the app says its name.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { dark, light } from '@prisme/tokens';
import sharp from 'sharp';

const BRAND = path.resolve(__dirname, '../../web/src/assets/brand');
const MARK = path.join(BRAND, 'prisme-mark.svg');
const WORDMARK = path.join(BRAND, 'prisme-wordmark-nav.svg');
const ASSETS = path.resolve(__dirname, '../assets');

type Box = { x: number; y: number; w: number; h: number };

/** Every asset is drawn on a 1024 square (Icon Composer's grid, and
 * Expo's expected source size for icons and splash). */
const SIZE = 1024;

/** The mark centered in a SIZE×SIZE SVG square, its bounding box scaled
 * to `fit` of the side — both dimensions constrained: the pinched P is
 * wider than tall, so width is the binding one. */
function markSquareSvg(source: string, color: string, fit: number): string {
  const [x, y, w, h] = source
    .match(/viewBox="([^"]+)"/)![1]
    .split(' ')
    .map(Number);
  const mark: Box = { x, y, w, h };
  const side = Math.max(mark.w, mark.h) / fit;
  const square: Box = {
    x: mark.x - (side - mark.w) / 2,
    y: mark.y - (side - mark.h) / 2,
    w: side,
    h: side,
  };
  return source
    .replace(
      /viewBox="[^"]+"/,
      `width="${SIZE}" height="${SIZE}" viewBox="${square.x} ${square.y} ${square.w} ${square.h}"`,
    )
    .replace(/ role="img" aria-label="Prisme"/, '')
    .replaceAll('currentColor', color);
}

function png(svg: string, background?: string): Promise<Buffer> {
  const image = sharp(Buffer.from(svg));
  return (background ? image.flatten({ background }) : image).png().toBuffer();
}

/** Icon Composer's color notation: `srgb:r,g,b,a`, channels in 0…1. */
function srgb(hex: string): string {
  const channels = [1, 3, 5].map((i) =>
    (Number.parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(5),
  );
  return `srgb:${channels.join(',')},1.00000`;
}

/** A light value plus its per-appearance overrides. */
function byAppearance(lightHex: string, darkHex: string, tintedHex?: string) {
  return [
    { value: { solid: srgb(lightHex) } },
    { appearance: 'dark', value: { solid: srgb(darkHex) } },
    ...(tintedHex
      ? [{ appearance: 'tinted', value: { solid: srgb(tintedHex) } }]
      : []),
  ];
}

// Glyph widths, as a fraction of each canvas.
// iOS: sized by eye against the system icons on the 1024pt grid.
const IOS_FIT = 0.6;
// Android adaptive: the 66dp safe circle is 0.61 of the 108dp canvas, and
// the P fills its top-left corner, so its whole box must sit inside the
// circle — 0.46 at most (box diagonal ~1.27 × width). That read oversized
// next to the Pixel launcher's own icons, themed or not; 0.36 matches
// their glyph scale (about half the visible circle).
const ANDROID_FIT = 0.36;
// Splash: Android 12+ masks the splash icon to a circle of 2/3 the image,
// so the wordmark's whole box must sit inside it. The wordmark is ~6:1,
// its diagonal barely longer than its width: 0.62 leaves a margin inside
// the 0.67 circle. iOS shares the asset.
const SPLASH_FIT = 0.62;

// The two colors outside the tokens, both luminance sources rather than
// colors: Android themes the monochrome layer from its alpha (any opaque
// color works), and iOS tints the glyph from its luminance — a white
// glyph keeps the most contrast; the dark ink all but vanished in
// tinted dark.
const THEMED_ICON_MASK = '#000000';
const TINTED_GLYPH = '#ffffff';

const iconJson = {
  'fill-specializations': byAppearance(light.canvas, dark.canvas),
  groups: [
    {
      layers: [
        {
          'fill-specializations': byAppearance(
            light.ink,
            dark.ink,
            TINTED_GLYPH,
          ),
          'image-name': 'prisme-mark.svg',
          name: 'prisme-mark',
        },
      ],
      shadow: { kind: 'neutral', opacity: 0.5 },
      // Solid glyph: translucency faded the ink to gray toward the
      // bottom — the mark is flat monochrome, like everywhere else.
      translucency: { enabled: false, value: 0.5 },
    },
  ],
  'supported-platforms': { squares: ['iOS'] },
};

async function main(): Promise<void> {
  const source = await readFile(MARK, 'utf8');
  const wordmark = await readFile(WORDMARK, 'utf8');
  const iosMark = markSquareSvg(source, light.ink, IOS_FIT);
  const files: Array<[string, string | Buffer]> = [
    ['prisme.icon/icon.json', `${JSON.stringify(iconJson, null, 2)}\n`],
    ['prisme.icon/Assets/prisme-mark.svg', iosMark],
    ['images/icon.png', await png(iosMark, light.canvas)],
    [
      'images/android-icon-foreground.png',
      await png(markSquareSvg(source, light.ink, ANDROID_FIT)),
    ],
    [
      'images/android-icon-monochrome.png',
      await png(markSquareSvg(source, THEMED_ICON_MASK, ANDROID_FIT)),
    ],
    [
      'images/splash-icon.png',
      await png(markSquareSvg(wordmark, light.ink, SPLASH_FIT)),
    ],
    [
      'images/splash-icon-dark.png',
      await png(markSquareSvg(wordmark, dark.ink, SPLASH_FIT)),
    ],
  ];

  // The Icon Composer document is a directory: rebuild it from scratch
  // so a renamed layer never leaves a stale asset behind.
  await rm(path.join(ASSETS, 'prisme.icon'), { recursive: true, force: true });
  for (const [name, content] of files) {
    const file = path.join(ASSETS, name);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
    console.log(`wrote assets/${name} (${content.length} bytes)`);
  }
}

// Not top-level await: mobile is a CommonJS package, so tsx runs this
// script as CJS.
main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
