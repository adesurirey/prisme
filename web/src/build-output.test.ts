/**
 * Build-output tests (issue #64): they assert on what the build actually
 * ships, not on source — the manifest must be copied to dist/ with the
 * agreed fields, the PNG icons must land in dist/icons/, and the rendered
 * HTML must reference them. `astro build` runs in beforeAll against a
 * committed fixture dataset (web/test-data), never against the repo's
 * data/: the archive shifts under every hourly run, and tests must not
 * (PRISME_DATA_DIR, data.ts — test infrastructure only). The fixture is a
 * faithful Edition artifact: windows consistent with builtAt,
 * latestStories (Nouveau) a subset of the day list plus one Story
 * playing the cut tail (ADR-0042 — in-window Articles, in neither
 * ranked list, unstamped: the 26th Story of a 26-Story pool, a state
 * the under-cap fixture cannot show faithfully), feedStories (Brûlant)
 * the day pool re-ranked by the double-decay feed key, stories (Top) the
 * Coverage key (ADR-0036, re-sorted by spec #158 — both ranked sorts
 * capped at 25 in production, ADR-0038; the fixture holds 3 Stories, so
 * its pages render under the cap and the count lines tell the artifact's
 * truth).
 *
 * The suite builds twice: the fixture as committed, and a derived copy
 * with an empty Nouveau window for the empty-state assertions.
 *
 * It also runs the app-artifact publish step (ADR-0043, issue #176) —
 * scripts/publish-app-artifact.mjs, the very script edition.yml runs —
 * against the freshly built output: edition.json and outlets.json must
 * ship byte-identical, and the rest of data/ must never land in dist.
 * The fixture carries decoy classifications.json and topics.json in the
 * real files' shapes so a copy-everything regression fails here.
 *
 * The Story files ship too, one per Story page (ADR-0044, issue #208):
 * /<storyDay>/<slug>.json out of `astro build` itself, from the page's own
 * path set — asserted as the Story file unchanged, and as the only JSON
 * under the day paths.
 *
 * So do the Share cards (ADR-0046, issue #239): /<storyDay>/<slug>.png
 * from the same path set, declared by each Story page instead of any
 * Outlet photo. The never-copy rules are asserted on the whole output: no
 * third-party image in any page's head metadata, no referrer stripping,
 * no optimized remote image — Outlet images load from their exact feed
 * URLs.
 *
 * The pages render with the fixture's outlets.json, the file the app
 * reads too (data.ts, ADR-0046). It hides La Croix's images and
 * withdraws one Ouest-France photo (issue #244): neither URL may ship
 * anywhere but the published data artifacts.
 */
import { execSync } from 'node:child_process';
import {
  cp,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Outlet, Story } from '@prisme/domain';
import {
  foundingInstant,
  OUTLETS_CHECKED_AT,
  storyAddress,
  storyOverview,
} from '@prisme/domain';
import { formatParisDate } from '@prisme/format';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEdition, loadOutlets } from './data';
import { latestEmptyLine } from './latest';
import { shareCardAlt } from './share-card';

const WEB_DIR = path.resolve(import.meta.dirname, '..');
const FIXTURE_DIR = path.join(WEB_DIR, 'test-data');

// The test process reads the same fixture the child build does (loadEdition
// in the assertions below); other test files never read data/.
process.env.PRISME_DATA_DIR = FIXTURE_DIR;

// The two builds, disambiguated: `fixtureDist` (renamed out of the way
// after build 1) is the committed fixture; `emptyDist` is the Astro
// default dist/ left by build 2, the derived empty-window fixture.
let fixtureDist: string;
let emptyDist: string;

beforeAll(async () => {
  // Strip a stray BASE_URL from the environment: some shells (agents, CI
  // wrappers) export one, and the child build would otherwise pick it up
  // instead of the configured / base.
  const env = { ...process.env };
  delete env.BASE_URL;
  env.PRISME_DATA_DIR = FIXTURE_DIR;

  // Build 1: the fixture as committed — renamed out of Astro's default
  // dist/ so build 2 can take that path.
  execSync('node_modules/.bin/astro build', {
    cwd: WEB_DIR,
    stdio: 'pipe',
    env,
  });
  // The CI publish step (edition.yml, ADR-0043, issue #176): the very
  // script CI runs, against the same freshly built output dir, reading
  // the same PRISME_DATA_DIR the build just consumed.
  execSync('node scripts/publish-app-artifact.mjs', {
    cwd: WEB_DIR,
    stdio: 'pipe',
    env,
  });
  fixtureDist = path.join(WEB_DIR, 'dist-fixture');
  await rename(path.join(WEB_DIR, 'dist'), fixtureDist);

  // Build 2: a derived copy with an empty Nouveau window — the
  // empty state is the one branch the committed fixture cannot show.
  const derived = path.join(
    await mkdtemp(path.join(tmpdir(), 'prisme-fixture-')),
    'test-data',
  );
  await cp(FIXTURE_DIR, derived, { recursive: true });
  const edition = JSON.parse(
    await readFile(path.join(derived, 'edition.json'), 'utf8'),
  );
  edition.latestStories = [];
  await writeFile(
    path.join(derived, 'edition.json'),
    `${JSON.stringify(edition, null, 2)}\n`,
  );
  env.PRISME_DATA_DIR = derived;
  execSync('node_modules/.bin/astro build', {
    cwd: WEB_DIR,
    stdio: 'pipe',
    env,
  });
  // dist (Astro's default) now holds the empty-window build.
  emptyDist = path.join(WEB_DIR, 'dist');
  await rm(derived, { recursive: true, force: true });
  // Two sequential astro builds: the default 10 s hook timeout is not
  // enough on CI runners (12.6 s there, ~7 s locally).
}, 120_000);

afterAll(async () => {
  await rm(fixtureDist, { recursive: true, force: true });
});

const edition = await loadEdition();
const builtAt = new Date(edition.builtAt);

const readDist = (relative: string, root: string = fixtureDist) =>
  readFile(path.join(root, relative), 'utf8');

/** The fixture's Story files — every one of them has a page. */
const storyFiles = async (): Promise<Story[]> =>
  Promise.all(
    (await readdir(path.join(FIXTURE_DIR, 'stories')))
      .filter((name) => name.endsWith('.json'))
      .map(
        async (name) =>
          JSON.parse(
            await readFile(path.join(FIXTURE_DIR, 'stories', name), 'utf8'),
          ) as Story,
      ),
  );

/** Every file of the build output, as site paths (`/a/b.html`). */
async function distFiles(root: string = fixtureDist): Promise<string[]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map(
      (entry) =>
        `/${path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')}`,
    );
}

/** An HTML attribute value as the browser reads it. */
const decodeAttr = (value: string) =>
  value
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&#x27;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');

/** A head <meta>'s content, by its property or name. */
function metaContent(html: string, key: string): string | undefined {
  const head = html.slice(0, html.indexOf('</head>'));
  for (const [tag] of head.matchAll(/<meta\s[^>]*>/g)) {
    if (!new RegExp(`(?:property|name)="${key}"`).test(tag)) continue;
    const content = /content="([^"]*)"/.exec(tag)?.[1];
    return content == null ? undefined : decodeAttr(content);
  }
  return undefined;
}

/** The parsed JSON-LD blocks of a page. */
const jsonLdBlocks = (html: string): unknown[] =>
  [
    ...html.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
    ),
  ].map((m) => JSON.parse(m[1]));

/** The windowed editions' temporal anchor, as a per-page assertion: the
 * anchor's <p> ships on every screen size (ADR-0029 lifted the
 * small-screen hiding — it only ever existed to make room for the
 * « Nouveau » pill), so its class carries neither `hidden` nor a
 * small-screen display switch. */
function expectAnchorVisible(html: string, label: string): void {
  const klass = new RegExp(`<p class="([^"]*)"[^>]*>${label}</p>`).exec(
    html,
  )?.[1];
  expect(klass, `anchor « ${label} » not found`).toBeDefined();
  expect(klass!.split(' ')).not.toContain('hidden');
  expect(klass!).not.toContain('sm:block');
}

/** The sorts select's options, in shipped order (ADR-0028/0029 as
 * re-sorted by spec #158 / ADR-0041: chronology-first — Nouveau, Brûlant,
 * Top; Brûlant is the home and the preselected sort on it). */
function optionsOf(html: string): {
  value: string;
  selected: boolean;
  label: string;
}[] {
  return [
    ...html.matchAll(/<option value="([^"]*)"([^>]*)>([^<]*)<\/option>/g),
  ].map((m) => ({
    value: m[1],
    selected: m[2].includes('selected'),
    label: m[3].trim(),
  }));
}

function expectPickerOrder(html: string): void {
  expect(optionsOf(html).map((o) => [o.value, o.label])).toEqual([
    ['/nouveau/', 'Tout'],
    ['/', 'Brûlant'],
    ['/top/', 'Top'],
  ]);
}

/** The noscript fallback's links, in shipped order — every edition but
 * the page's own (exactly one h1, exactly one self). */
function noscriptHrefs(html: string): string[] {
  const noscript = /<noscript>([\s\S]*?)<\/noscript>/.exec(html)?.[1] ?? '';
  return [...noscript.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
}

/** Module-script chunk names, hashed: Astro names chunks
 * <route>_<…>.<content-hash>.js, so identical glue code ships under the
 * identical hash whatever the page. */
function chunkHashes(html: string): string[] {
  return [
    ...html.matchAll(
      /<script type="module" src="\/_astro\/[^"]+\.([A-Za-z0-9_-]+)\.js"/g,
    ),
  ].map((m) => m[1]);
}

/** The built chunks a page pulls — its own module scripts plus, one hop
 * deep, what they import (the trending glue is a two-chunk chain). */
async function scriptChunkTexts(html: string): Promise<string[]> {
  const texts: string[] = [];
  for (const m of html.matchAll(
    /<script type="module" src="\/(_astro\/[^"]+)"/g,
  )) {
    const text = await readFile(path.join(fixtureDist, m[1]), 'utf8');
    texts.push(text);
    for (const dep of text.matchAll(/(?:from|import)"\.\/([^"]+)"/g)) {
      texts.push(
        await readFile(path.join(fixtureDist, '_astro', dep[1]), 'utf8'),
      );
    }
  }
  return texts;
}

/** The founding time shipped in a built card (issue #136): pick the first
 * Story past the hero — the lead renders in the hero variant, whose
 * caption line carries its own spelled-out « publié il y a … » — with a
 * founding instant, and assert the card carries the formatted time. */
async function expectCardFoundingTime(html: string, stories: Story[]) {
  let picked: { story: Story; instant: number } | undefined;
  for (const story of stories.slice(1)) {
    const instant = foundingInstant(story);
    if (instant !== undefined) {
      picked = { story, instant };
      break;
    }
  }
  if (!picked)
    throw new Error(
      'no Story with a founding instant beyond the hero — cannot test',
    );
  const iso = new Date(picked.instant).toISOString();
  const at = html.indexOf(`data-story-id="${picked.story.id}"`);
  expect(at).toBeGreaterThan(-1);
  const card = html.slice(at, html.indexOf('</article>', at));
  // One <time> after the Coverage count — no prefix, on every screen
  // size (the « taux % bord » gives way to it under sm:); the script
  // refreshes its text from the datetime.
  expect(card).toMatch(
    new RegExp(
      `<time data-story-age[^>]*datetime="${iso}"[^>]*>(\\d+ min|\\d+h|\\d+j)</time>`,
      'i',
    ),
  );
}

describe('PWA manifest', () => {
  it('is served from the build output and parses', async () => {
    const manifest = JSON.parse(
      await readFile(path.join(fixtureDist, 'manifest.webmanifest'), 'utf8'),
    );
    expect(manifest.name).toBe('Prisme');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.theme_color).toBe('#fcfcfc');
    expect(manifest.background_color).toBe('#fcfcfc');
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: '/icons/icon-192.png' }),
        expect.objectContaining({ src: '/icons/icon-512.png' }),
        expect.objectContaining({
          src: '/icons/maskable-512.png',
          purpose: 'maskable',
        }),
      ]),
    );
  });

  it('references the icon PNGs that are actually built', async () => {
    const manifest = JSON.parse(
      await readFile(path.join(fixtureDist, 'manifest.webmanifest'), 'utf8'),
    );
    for (const icon of manifest.icons) {
      const file = path.join(fixtureDist, icon.src.replace(/^\//, ''));
      const bytes = await readFile(file);
      // PNG magic number.
      expect([...bytes.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    }
    for (const name of [
      'icons/apple-touch-icon.png',
      'icons/maskable-192.png',
    ]) {
      expect((await stat(path.join(fixtureDist, name))).isFile()).toBe(true);
    }
  });
});

describe('page head tags', () => {
  it('references the manifest and the apple-touch-icon', async () => {
    const html = await readDist('index.html');
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(html).toContain(
      'rel="apple-touch-icon" href="/icons/apple-touch-icon.png"',
    );
    expect(html).toContain('name="apple-mobile-web-app-capable" content="yes"');
    expect(html).toContain(
      'name="apple-mobile-web-app-title" content="Prisme"',
    );
  });
});

describe('the sorts picker (ADR-0028, as re-sorted by ADR-0041)', () => {
  it('reads chronology-first on every page: Tout, Brûlant, Top', async () => {
    for (const page of ['index.html', 'nouveau/index.html', 'top/index.html']) {
      expectPickerOrder(await readDist(page));
    }
  });

  it("arrives preselected on the page's own sort, with noscript links to the others", async () => {
    const home = await readDist('index.html');
    const nouveau = await readDist('nouveau/index.html');
    const top = await readDist('top/index.html');
    expect(home).toContain('<option value="/" selected>');
    expect(noscriptHrefs(home)).toEqual(['/nouveau/', '/top/']);
    expect(nouveau).toContain('<option value="/nouveau/" selected>');
    expect(noscriptHrefs(nouveau)).toEqual(['/', '/top/']);
    expect(top).toContain('<option value="/top/" selected>');
    expect(noscriptHrefs(top)).toEqual(['/nouveau/', '/']);
  });

  it('shows the temporal anchors on every screen size (ADR-0029)', async () => {
    const topAnchor = `${formatParisDate(builtAt, {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    })} ${formatParisDate(builtAt, { year: 'numeric' })}`;
    // Brûlant carries the pool's anchor (the same 24 hours as Top and
    // Nouveau: what differs is the order); Top keeps the day-date
    // anchor; Nouveau names its founding window (ADR-0040).
    expectAnchorVisible(await readDist('index.html'), '24 dernières heures');
    expectAnchorVisible(
      await readDist('nouveau/index.html'),
      '24 dernières heures',
    );
    expectAnchorVisible(await readDist('top/index.html'), topAnchor);
  });
});

describe('« Nouveau » sort (issue #137, ADR-0029, widened by ADR-0040)', () => {
  it("prerenders latest-first with la Une's anatomy: hero, cards, load-more, count line", async () => {
    const html = await readDist('nouveau/index.html');
    // One h1 naming the surface; the sort is the select's setting.
    expect(html).toMatch(/<h1[^>]*>\s*À la une\s*<\/h1>/);
    expect(html).not.toMatch(/<h1[^>]*>\s*Nouveau\s*<\/h1>/);
    // The stories ship in the artifact's latest-first order — founding
    // instant descending — hero first, cards after. The count line
    // renders the artifact's length; the web layer never re-caps.
    const ids = [...html.matchAll(/data-story-id="([^"]*)"/g)].map((m) => m[1]);
    expect(ids).toEqual(edition.latestStories.map((s) => s.id));
    expect(html).toContain('data-load-more');
    expect(html).toContain(
      `${edition.latestStories.length} sujets — dernier point à 20\u202Fh\u202F45`,
    );
  });

  it('is noindexed with a canonical, like every alternate sort (ADR-0028)', async () => {
    const html = await readDist('nouveau/index.html');
    expect(html).toContain(
      '<link rel="canonical" href="https://leprisme.info/nouveau/">',
    );
    // Meta noindex with crawl allowed — a robots.txt disallow would hide
    // the page from the very crawler that must read the noindex.
    expect(html).toContain('<meta name="robots" content="noindex"');
  });

  it('stays out of the sitemap with « Top » (ADR-0028)', async () => {
    const sitemap = await readDist('sitemap-0.xml');
    expect(sitemap).not.toContain('<loc>https://leprisme.info/nouveau/</loc>');
    expect(sitemap).not.toContain('<loc>https://leprisme.info/top/</loc>');
    expect(sitemap).toContain('<loc>https://leprisme.info/</loc>');
  });

  it('wires the badge script through the same code path as la Une', async () => {
    const home = await readDist('index.html');
    const nouveau = await readDist('nouveau/index.html');
    const top = await readDist('top/index.html');
    // The shared glue: a chunk hash home, Nouveau and Top all ship and
    // the Méthode page doesn't — identical bundled code, not a copy
    // (ADR-0029, extended to every sort page by ADR-0036/0041).
    const homeHashes = new Set(chunkHashes(home));
    const nouveauHashes = new Set(chunkHashes(nouveau));
    const topHashes = new Set(chunkHashes(top));
    const methodeHashes = new Set(
      chunkHashes(await readDist('methode/index.html')),
    );
    const shared = [...homeHashes].filter(
      (h) => nouveauHashes.has(h) && topHashes.has(h) && !methodeHashes.has(h),
    );
    expect(shared).toHaveLength(1);
    // That glue leads to the trending module — the baseline key and the
    // badge slot are in the page's chunk graph.
    const texts = await scriptChunkTexts(nouveau);
    const joined = texts.join('\n');
    expect(joined).toContain('prisme.seenStories');
    expect(joined).toContain('data-trending-slot');
  });

  it('renders the empty state naming the window and the last collection time', async () => {
    // The derived empty-window build (emptyDist, build 2 of beforeAll).
    const html = await readFile(
      path.join(emptyDist, 'nouveau', 'index.html'),
      'utf8',
    );
    expect(html).toContain(latestEmptyLine(builtAt));
    // The empty branch renders no list at all: no hero, no cards, no
    // load-more, no count line.
    expect(html).not.toContain('data-story-id');
    expect(html).not.toContain('<article');
    expect(html).not.toContain('dernier point à');
  });
});

describe('« Top » sort (ADR-0041)', () => {
  it("prerenders the Coverage key's order with la Une's anatomy: hero, cards, load-more, count line", async () => {
    const html = await readDist('top/index.html');
    // One h1 naming the surface; the sort is the select's setting.
    expect(html).toMatch(/<h1[^>]*>\s*À la une\s*<\/h1>/);
    expect(html).not.toMatch(/<h1[^>]*>\s*Top\s*<\/h1>/);
    // The stories ship in the artifact's Coverage order — most reporting
    // Outlets first — hero first, cards after; the count line renders
    // the artifact's length, never a web-layer cap.
    const ids = [...html.matchAll(/data-story-id="([^"]*)"/g)].map((m) => m[1]);
    expect(ids).toEqual(edition.stories.map((s) => s.id));
    expect(html).toContain('data-load-more');
    expect(html).toContain(
      `${edition.stories.length} sujets — dernier point à 20\u202Fh\u202F45`,
    );
  });

  it('is noindexed with a canonical, like every alternate sort (ADR-0028)', async () => {
    const html = await readDist('top/index.html');
    expect(html).toContain(
      '<link rel="canonical" href="https://leprisme.info/top/">',
    );
    expect(html).toContain('<meta name="robots" content="noindex"');
  });

  it('ships the founding time on its cards — every timeline edition', async () => {
    const top = await readDist('top/index.html');
    await expectCardFoundingTime(top, edition.stories);
  });
});

describe('« En direct » and « Le fil » are gone (ADR-0041)', () => {
  it('builds no /en-direct/, /le-fil/ or /7-jours/ page', async () => {
    await expect(readDist('en-direct/index.html')).rejects.toThrow();
    await expect(readDist('le-fil/index.html')).rejects.toThrow();
    await expect(readDist('7-jours/index.html')).rejects.toThrow();
  });

  it('no longer names them anywhere on the shipped pages', async () => {
    for (const page of ['index.html', 'nouveau/index.html', 'top/index.html']) {
      const html = await readDist(page);
      expect(html).not.toContain('En direct');
      expect(html).not.toContain('Le fil');
      expect(html).not.toContain("Aujourd'hui");
    }
  });
});

describe('the home is Brûlant (spec #158, ADR-0039)', () => {
  it('opens on « À la une » with the select on « Brûlant » (ADR-0028)', async () => {
    const home = await readDist('index.html');
    // The h1 names the surface on every sort; the sort is the select's
    // preselected value.
    expect(home).toMatch(/<h1[^>]*>\s*À la une\s*<\/h1>/);
    expect(home).not.toMatch(/<h1[^>]*>\s*Brûlant\s*<\/h1>/);
    expect(home).toContain('data-edition-switcher');
    // The per-reader pill is gone entirely (ADR-0029): no hook anywhere.
    expect(home).not.toContain('data-new-pill');
  });

  it("prerenders the artifact's feedStories order — the only indexed ordering", async () => {
    const home = await readDist('index.html');
    const ids = [...home.matchAll(/data-story-id="([^"]*)"/g)].map((m) => m[1]);
    expect(ids).toEqual(edition.feedStories.map((s) => s.id));
    expect(home).toContain(
      `${edition.feedStories.length} sujets — dernier point à 20\u202Fh\u202F45`,
    );
    // Indexed: no noindex tag, unlike the alternate sorts.
    expect(home).not.toContain('name="robots"');
  });
});

describe('card founding time (issue #136, ADR-0029)', () => {
  it('ships the founding time after the Coverage count on the home cards', async () => {
    const home = await readDist('index.html');
    await expectCardFoundingTime(home, edition.feedStories);
  });

  it('ships it on the « Nouveau » cards — the timeline sort', async () => {
    const nouveau = await readDist('nouveau/index.html');
    await expectCardFoundingTime(nouveau, edition.latestStories);
  });
});

describe('coverage chronology (ADR-0032)', () => {
  it("ships the Story's life chart on the Story page — and only there", async () => {
    const story = edition.stories[0]!;
    const page = await readDist(`${storyAddress(story).page}index.html`);
    // The chart: a stacked SVG with a native <title> per bin and the
    // span aria line — prerendered, no client script.
    expect(page).toContain('<svg');
    expect(page).toContain('Chronologie des publications : ');
    expect(page).toMatch(/\d+ articles? sur \d+ (heures?|jours?)/);
    expect(page).toContain('<title>');
    // The cards keep the per-reader badge (ADR-0029) and carry no chart.
    const home = await readDist('index.html');
    expect(home).not.toContain('Chronologie des publications');
  });
});

describe('the displayable-image rule (issue #241)', () => {
  // The fixture's « gouvernement » Story — every sort's hero — carries an
  // image on its newest news Article, from Les Échos: an Outlet not in
  // the config, so its image is never displayable. Le Monde's older one
  // covers the Story instead.
  const UNKNOWN_IMAGE = 'https://www.exemple.fr/lesechos/illustration.jpg';
  const COVER_IMAGE = 'https://www.exemple.fr/le-monde/illustration.jpg';
  const story = edition.feedStories[0]!;

  const htmlFiles = async (dir: string): Promise<string[]> =>
    (await readdir(dir, { recursive: true }))
      .filter((name) => name.endsWith('.html'))
      .map((name) => path.join(dir, name));

  it('never displays an unknown Outlet’s image, on any page', async () => {
    expect(
      story.articles.some(
        (a) => a.outletId === 'lesechos' && a.imageUrl === UNKNOWN_IMAGE,
      ),
    ).toBe(true);
    // No page carries it — no <img src>, no og:image, no JSON-LD image,
    // and not the hydrated Article list's props either: the island gets
    // the image rule's answer, never the raw feed URL.
    for (const file of await htmlFiles(fixtureDist)) {
      const html = await readFile(file, 'utf8');
      expect(html).not.toContain(UNKNOWN_IMAGE);
    }
  });

  it('covers the heroes with the next displayable image, credited', async () => {
    for (const page of ['index.html', 'nouveau/index.html', 'top/index.html']) {
      const html = await readDist(page);
      const at = html.indexOf(`data-story-id="${story.id}"`);
      const hero = html.slice(at, html.indexOf('</article>', at));
      expect(hero).toContain(`src="${COVER_IMAGE}"`);
      expect(hero).toContain('title="Le Monde"');
    }
    const page = await readDist(`${storyAddress(story).page}index.html`);
    expect(page).toContain(`src="${COVER_IMAGE}"`);
    expect(page).toMatch(/>Le Monde<\/span><\/a>\s*<\/figcaption>/);
  });

  it('credits a feed-named photographer: « <credit>, via <Outlet> » (issue #243)', async () => {
    // The fixture's « assemblee » Story carries one image, from Le Figaro,
    // whose feed named an author. Its card thumbnail and its Story page
    // hero show the author, then the Outlet it came through.
    const credited = edition.feedStories.find(
      (s) => s.slug === 'assemblee-rejette-motion-censure',
    )!;
    const CREDITED_IMAGE = 'https://www.exemple.fr/le-figaro/illustration.jpg';
    const line = 'NICOLAS TUCAT / AFP, via Le Figaro';
    const home = await readDist('index.html');
    const at = home.indexOf(`data-story-id="${credited.id}"`);
    const card = home.slice(at, home.indexOf('</article>', at));
    expect(card).toContain(`src="${CREDITED_IMAGE}"`);
    expect(card).toContain(`title="${line}"`);
    const page = await readDist(`${storyAddress(credited).page}index.html`);
    expect(page).toContain(`src="${CREDITED_IMAGE}"`);
    expect(page).toContain(`${line}</span></a>`);
    // The Story whose feed named no author keeps crediting the Outlet.
    expect(home).not.toContain('NICOLAS TUCAT / AFP, via Le Monde');
  });

  it('draws the placeholder mark on the unknown Outlet’s Article row', async () => {
    const article = story.articles.find((a) => a.outletId === 'lesechos')!;
    const page = await readDist(`${storyAddress(story).page}index.html`);
    const at = page.indexOf(`href="${article.url}"`);
    expect(at).toBeGreaterThan(-1);
    const row = page.slice(at, page.indexOf('</a>', at));
    expect(row).not.toContain('<img');
    expect(row).toContain('<svg');
  });
});

describe('withdrawing images (ADR-0046, issue #244)', () => {
  // The fixture's outlets.json hides La Croix's images and withdraws one
  // Ouest-France photo. Both are the newest images of the « gouvernement »
  // Story, whose cover falls to Le Monde's. In the « assemblée » Story,
  // La Croix's newer photo gives way to Le Figaro's credited one. The same
  // withdrawn photo is the only image of the « banque » Story, which keeps
  // the placeholder.
  const WITHDRAWN = 'https://www.exemple.fr/ouest-france/photo-retiree.jpg';
  const gouvernement = edition.feedStories[0]!;
  const banque = edition.stories.find(
    (s) => s.slug === 'banque-france-abaisse-prevision-croissance',
  )!;

  /** Every image URL the rule refuses in the fixture: La Croix's, hidden,
   *  and the withdrawn one. */
  async function refusedUrls(): Promise<string[]> {
    const hidden = (await storyFiles())
      .flatMap((s) => s.articles)
      .filter((a) => a.outletId === 'la-croix' && a.imageUrl)
      .map((a) => a.imageUrl!);
    return [...new Set([...hidden, WITHDRAWN])];
  }

  it('the fixture carries a hidden Outlet image and a withdrawn one, both newer than the cover', async () => {
    const outlets = await loadOutlets();
    const policy = (id: string) =>
      outlets.find((o) => o.id === id)!.imagePolicy;
    expect(policy('la-croix').display).toBe('hidden');
    expect(policy('ouest-france').withdrawn).toEqual([WITHDRAWN]);
    expect(await refusedUrls()).toHaveLength(3);
    const byOutlet = (id: string) =>
      gouvernement.articles.find((a) => a.outletId === id)!;
    expect(byOutlet('ouest-france').imageUrl).toBe(WITHDRAWN);
    for (const id of ['la-croix', 'ouest-france'])
      expect(byOutlet(id).publishedAt > byOutlet('le-monde').publishedAt).toBe(
        true,
      );
  });

  it('ships no refused image URL anywhere but the published data artifacts', async () => {
    // Withdrawal is a display rule: the URL stays in the record —
    // edition.json, outlets.json and the Story files, published unchanged
    // (ADR-0043, ADR-0044) — and nowhere else: no page, script, style,
    // card, sitemap or feed carries it, not even as island data.
    const artifacts = new Set([
      '/edition.json',
      '/outlets.json',
      ...(await storyFiles()).map((s) => storyAddress(s).data),
    ]);
    const urls = await refusedUrls();
    let scanned = 0;
    for (const file of await distFiles()) {
      if (artifacts.has(file)) continue;
      const text = (await readFile(path.join(fixtureDist, file))).toString(
        'latin1',
      );
      for (const url of urls) {
        expect(text, `${file}: ${url}`).not.toContain(url);
        expect(text, `${file}: ${url}`).not.toContain(
          url.replaceAll('/', '\\/'),
        );
      }
      scanned++;
    }
    expect(scanned).toBeGreaterThan(artifacts.size);
    // The record keeps them, unchanged.
    const published = await readDist('edition.json');
    for (const url of urls) expect(published).toContain(url);
  });

  it('covers the Story with the next displayable image', async () => {
    const cover = 'https://www.exemple.fr/le-monde/illustration.jpg';
    const page = await readDist(`${storyAddress(gouvernement).page}index.html`);
    const hero = page.slice(0, page.indexOf('<h1'));
    expect(hero).toContain(`src="${cover}"`);
    const home = await readDist('index.html');
    const at = home.indexOf(`data-story-id="${gouvernement.id}"`);
    expect(home.slice(at, home.indexOf('</article>', at))).toContain(
      `src="${cover}"`,
    );
  });

  it('keeps the placeholder when no image of the Story is displayable', async () => {
    expect(banque.articles.some((a) => a.imageUrl === WITHDRAWN)).toBe(true);
    const page = await readDist(`${storyAddress(banque).page}index.html`);
    // No hero: the page opens on its title, with no remote image at all.
    expect(page).not.toMatch(/<img\s[^>]*src="https:\/\/www\.exemple\.fr/);
    const home = await readDist('index.html');
    const at = home.indexOf(`data-story-id="${banque.id}"`);
    expect(at).toBeGreaterThan(-1);
    const card = home.slice(at, home.indexOf('</article>', at));
    expect(card).not.toContain('<img');
    expect(card).toContain('<svg');
  });

  it("keeps the hidden and withdrawn Articles' headlines and links, with the placeholder", async () => {
    const page = await readDist(`${storyAddress(gouvernement).page}index.html`);
    for (const id of ['la-croix', 'ouest-france']) {
      const article = gouvernement.articles.find((a) => a.outletId === id)!;
      const at = page.indexOf(`href="${article.url}"`);
      expect(at, id).toBeGreaterThan(-1);
      const row = page.slice(at, page.indexOf('</a>', at));
      expect(row, id).toContain('Budget');
      expect(row, id).not.toContain('<img');
      expect(row, id).toContain('<svg');
    }
  });
});

describe('the legal page (mentions légales)', () => {
  it('carries the images-and-removals section (ADR-0046, issue #244)', async () => {
    const html = await readDist('mentions-legales/index.html');
    const at = html.indexOf('Images et demandes de retrait');
    expect(at).toBeGreaterThan(-1);
    const section = html
      .slice(at, html.indexOf('</div>', at))
      .replace(/\s+/g, ' ');
    expect(section).toContain('serveurs des médias');
    expect(section).toContain('jamais copiée');
    expect(section).toContain('crédit');
    expect(section).toContain('lien vers l’article');
    expect(section).toContain('mailto:salves.panache.8i@icloud.com');
    expect(section).toContain('48 heures');
  });
});

describe('hero credits (issue #242)', () => {
  // The fixture's « gouvernement » Story, every sort's hero: Le Monde's
  // photo covers it (see the image-rule suite above).
  const story = edition.feedStories[0]!;
  const COVER_IMAGE = 'https://www.exemple.fr/le-monde/illustration.jpg';
  const coverArticle = story.articles.find((a) => a.imageUrl === COVER_IMAGE)!;
  const storyPage = () => readDist(`${storyAddress(story).page}index.html`);
  const figcaption = (html: string) => {
    const at = html.indexOf('<figcaption');
    expect(at).toBeGreaterThan(-1);
    return html.slice(at, html.indexOf('</figcaption>', at));
  };
  const text = (html: string) => html.replace(/<[^>]+>/g, '').trim();
  // The pill rides the photo's corner: positioned over the figure, whose
  // only other child is the photo band.
  const overlaid = (html: string, caption: string) => {
    expect(caption).toMatch(/^<figcaption class="absolute /);
    const figure = html.lastIndexOf('<figure', html.indexOf(caption));
    expect(html.slice(figure, html.indexOf('>', figure))).toContain(
      'class="relative"',
    );
  };

  it('pins the home heroes’ Photo credit line on the photo, plain text inside the one link', async () => {
    for (const page of ['index.html', 'nouveau/index.html', 'top/index.html']) {
      const html = await readDist(page);
      const at = html.indexOf(`data-story-id="${story.id}"`);
      const hero = html.slice(at, html.indexOf('</article>', at));
      const caption = figcaption(hero);
      expect(text(caption)).toBe('Crédit photo : Le Monde');
      expect(caption).toContain(
        '<span class="sr-only">Crédit photo : </span>Le Monde',
      );
      // Never cut: a cut credit names the wrong author (ADR-0046).
      expect(caption).not.toContain('truncate');
      overlaid(hero, caption);
      expect(caption).not.toContain('<a');
      // The whole hero stays one link to the Story.
      expect(hero.match(/<a\s/g)).toHaveLength(1);
    }
  });

  it('links the Story page’s credit pill to the photo’s Article, in a new tab, noopener', async () => {
    const page = await storyPage();
    const caption = figcaption(page);
    // Only the label is hidden; the credit itself shows.
    expect(caption).toContain(
      '<span class="sr-only">Crédit photo : </span>Le Monde',
    );
    overlaid(page, caption);
    const link = caption.match(/<a\s[^>]*>(.*?)<\/a>/);
    expect(text(link?.[1] ?? '')).toBe('Crédit photo : Le Monde');
    expect(link?.[0]).toContain(`href="${coverArticle.url}"`);
    expect(link?.[0]).toContain('target="_blank"');
    expect(link?.[0]).toContain('rel="noopener"');
  });

  it('folds no ⓘ credit away: no <details> on the Story page', async () => {
    expect(await storyPage()).not.toContain('<details');
  });

  it('keeps noopener and drops noreferrer on every Article link', async () => {
    const page = await storyPage();
    expect(page).not.toContain('noreferrer');
    for (const article of story.articles) {
      const at = page.indexOf(`href="${article.url}"`);
      expect(at).toBeGreaterThan(-1);
      const tag = page.slice(page.lastIndexOf('<a', at), page.indexOf('>', at));
      expect(tag).toContain('rel="noopener"');
    }
  });

  it('gives every thumbnail its Photo credit line as hover title', async () => {
    const page = await storyPage();
    const at = page.indexOf(
      `href="${coverArticle.url}"`,
      page.indexOf('</figure>'),
    );
    const row = page.slice(at, page.indexOf('</a>', at));
    expect(row).toContain(`src="${COVER_IMAGE}"`);
    expect(row).toContain('title="Le Monde"');
    for (const page of ['index.html', 'nouveau/index.html', 'top/index.html']) {
      for (const img of (await readDist(page)).match(/<img\s[^>]*>/g) ?? []) {
        expect(img).toMatch(/title="[^"]+"/);
      }
    }
  });

  it('says where the photos come from, on the Méthode and legal pages', async () => {
    expect(await readDist('methode/index.html')).toContain(
      'n’héberge aucune image',
    );
    const legal = await readDist('mentions-legales/index.html');
    expect(legal).toContain('sans copie, chacune avec son');
    expect(legal).not.toContain('chapôs');
    expect(legal).not.toContain('déjà publics');
  });
});

describe('SEO head tags (robots, sitemap, canonical, OG/Twitter, JSON-LD)', () => {
  it('ships robots.txt pointing at the sitemap', async () => {
    const robots = await readDist('robots.txt');
    expect(robots).toContain(
      'Sitemap: https://leprisme.info/sitemap-index.xml',
    );
  });

  it('emits sitemap-index.xml with the Edition and Story URLs', async () => {
    const index = await readDist('sitemap-index.xml');
    expect(index).toContain('/sitemap-0.xml');
    const sitemap = await readDist('sitemap-0.xml');
    expect(sitemap).toContain('<loc>https://leprisme.info/</loc>');
    expect(sitemap).toContain(
      '<loc>https://leprisme.info/classement-politique-des-medias/</loc>',
    );
    expect(sitemap).toContain('<loc>https://leprisme.info/methode/</loc>');
    // At least one Story URL under its own day.
    expect(sitemap).toMatch(/<loc>https:\/\/leprisme.info\/20\d\d-\d\d-\d\d\//);
  });

  it('indexes only once-in-Edition Story pages — the cut tail is noindexed and unsitemapped (ADR-0042)', async () => {
    // The fixture's cut tail: a live Story with in-window Articles that
    // never ranked into the capped sorts, so no everInEdition stamp —
    // linked from Nouveau (uncapped), never from the home.
    const doomed = edition.latestStories.find((s) => s.everInEdition !== true)!;
    expect(doomed).toBeDefined();
    const sitemap = await readDist('sitemap-0.xml');
    expect(sitemap).not.toContain(
      `<loc>https://leprisme.info${storyAddress(doomed).page}</loc>`,
    );
    expect(await readDist(`${storyAddress(doomed).page}index.html`)).toContain(
      '<meta name="robots" content="noindex"',
    );
    // A once-in-Edition Story: permanent page (ADR-0005), sitemapped and
    // indexable.
    const ranked = edition.stories[0]!;
    expect(sitemap).toContain(
      `<loc>https://leprisme.info${storyAddress(ranked).page}</loc>`,
    );
    expect(
      await readDist(`${storyAddress(ranked).page}index.html`),
    ).not.toContain('name="robots"');
  });

  it('noindexes the alternate sorts and leaves the home indexable (ADR-0028)', async () => {
    const home = await readDist('index.html');
    // Meta noindex with crawl allowed — a robots.txt disallow would
    // hide the page from the very crawler that must read the noindex.
    expect(await readDist('nouveau/index.html')).toContain(
      '<meta name="robots" content="noindex"',
    );
    expect(await readDist('top/index.html')).toContain(
      '<meta name="robots" content="noindex"',
    );
    expect(home).not.toContain('name="robots"');
  });

  it('gives every page a canonical, og:url and Twitter card', async () => {
    const home = await readDist('index.html');
    expect(home).toContain(
      '<link rel="canonical" href="https://leprisme.info/">',
    );
    expect(home).toContain(
      '<meta property="og:url" content="https://leprisme.info/">',
    );
    expect(home).toContain('property="og:site_name" content="Prisme"');
    // No ogImage passed → the site-wide fallback brand card.
    expect(home).toContain(
      'property="og:image" content="https://leprisme.info/og-default.png"',
    );
    expect(home).toContain('name="twitter:card" content="summary_large_image"');

    const classement = await readDist(
      'classement-politique-des-medias/index.html',
    );
    expect(classement).toContain(
      '<link rel="canonical" href="https://leprisme.info/classement-politique-des-medias/">',
    );
  });

  it('emits NewsArticle JSON-LD with isBasedOn on a Story page', async () => {
    const storyDir = (await readdir(path.join(fixtureDist, '2026-10-15'))).find(
      (name) => !name.startsWith('.'),
    );
    expect(storyDir).toBeDefined();
    const html = await readDist(`2026-10-15/${storyDir}/index.html`);
    expect(html).toContain('"@type":"NewsArticle"');
    expect(html).toContain('"isBasedOn":');
    expect(html).toContain('property="article:published_time"');
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    // Site-wide identity JSON-LD is also present.
    expect(html).toContain('"@type":"WebSite"');
  });

  it('dates the classement page twice — visible stamp + WebPage JSON-LD', async () => {
    // Google's snippet date annotation (“10 oct. 2026” under the result)
    // trusts the structured date only when the page also shows one, so the
    // page emits both from the same hand-maintained constants.
    const classement = await readDist(
      'classement-politique-des-medias/index.html',
    );
    expect(classement).toContain('"@type":"WebPage"');
    expect(classement).toContain('"datePublished":"2026-10-07');
    // The freshness stamp is the shared verification day — read from the
    // domain constant instead of a literal that would drift at every
    // re-verification of the Outlets.
    expect(classement).toContain(`"dateModified":"${OUTLETS_CHECKED_AT}`);
    expect(classement).toContain('Mis à jour le');
    expect(classement).toContain(`datetime="${OUTLETS_CHECKED_AT}`);
  });

  it('ships the branded French 404 page', async () => {
    const html = await readDist('404.html');
    expect(html).toContain("Cette page n'existe pas");
    // The Story-page back link is the way home — no separate CTA style.
    expect(html).toContain('À la une');
  });
});

describe('in-page anchors (PageToc « Sur cette page »)', () => {
  // Every same-page anchor (`href="#…"`) must land on an id in the same
  // document — a table of contents that points nowhere is worse than none.
  const deadAnchors = async (page: string) => {
    const html = await readDist(page);
    const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    return [...html.matchAll(/href="#([^"]+)"/g)]
      .map((m) => m[1])
      .filter((hash) => !ids.has(hash));
  };

  it('ships the « Sur cette page » nav on both long static pages', async () => {
    const methode = await readDist('methode/index.html');
    expect(methode).toContain('aria-label="Sur cette page"');
    const classement = await readDist(
      'classement-politique-des-medias/index.html',
    );
    expect(classement).toContain('aria-label="Sur cette page"');
  });

  it('resolves every anchor on the methode page', async () => {
    expect(await deadAnchors('methode/index.html')).toEqual([]);
  });

  it('resolves every anchor on the classement page', async () => {
    expect(
      await deadAnchors('classement-politique-des-medias/index.html'),
    ).toEqual([]);
  });
});

describe('app mode (issue #229)', () => {
  const STATIC_PAGES = [
    'methode/index.html',
    'classement-politique-des-medias/index.html',
  ];

  /** The opening tag of every element carrying the app-mode marker. */
  const hiddenInAppMode = (html: string) =>
    [...html.matchAll(/<[^>]*\sdata-app-hidden[\s>][^>]*>?/g)].map((m) => m[0]);

  it.each(STATIC_PAGES)(
    '%s runs the switch inline in <head>, before first paint',
    async (page) => {
      const html = await readDist(page);
      const head = html.slice(0, html.indexOf('</head>'));
      const script = await readFile(
        path.join(WEB_DIR, 'src/app-mode.js'),
        'utf8',
      );
      // A classic inline script, verbatim — not a deferred module.
      expect(head).toContain(`<script>${script}</script>`);
    },
  );

  it.each(STATIC_PAGES)(
    '%s marks the site chrome for app mode to hide',
    async (page) => {
      const marked = hiddenInAppMode(await readDist(page));

      expect(marked.some((tag) => tag.startsWith('<header'))).toBe(true);
      expect(marked.some((tag) => tag.startsWith('<footer'))).toBe(true);
      expect(
        marked.some((tag) => tag.includes('aria-label="Sur cette page"')),
      ).toBe(true);
      // « ← À la une » — the back link's paragraph.
      expect(marked.some((tag) => tag.startsWith('<p'))).toBe(true);
      expect(marked).toHaveLength(4);
    },
  );

  it('ships the rule that hides the marked chrome under <html data-app> only', async () => {
    const html = await readDist('methode/index.html');
    const css = (
      await Promise.all(
        [
          ...html.matchAll(
            /<link rel="stylesheet" href="\/(_astro\/[^"]+\.css)"/g,
          ),
        ].map((m) => readFile(path.join(fixtureDist, m[1]), 'utf8')),
      )
    ).join('');

    expect(css).toMatch(
      /html\[data-app\]\s*\[data-app-hidden\]\s*\{\s*display:\s*none/,
    );
  });
});

describe('the app data artifact (ADR-0043, issue #176)', () => {
  it('publishes edition.json and outlets.json byte-identical into the build output', async () => {
    // "No transformation, no second shape" (ADR-0043): the shipped files
    // are the pipeline's own — byte-identity is the whole copy contract,
    // and since the pages render from that same fixture data, the JSON
    // the app fetches is the Edition the HTML was rendered from.
    for (const name of ['edition.json', 'outlets.json']) {
      const shipped = await readFile(path.join(fixtureDist, name));
      const source = await readFile(path.join(FIXTURE_DIR, name));
      expect(shipped.equals(source)).toBe(true);
    }
  });

  it('ships outlets.json in the public Outlet shape — nothing more', async () => {
    // The app types the files with @prisme/domain unchanged (ADR-0043):
    // identity, feeds, the sourced Reach figure and the image policy —
    // sources, notes and checks stay in the domain module.
    const outlets = JSON.parse(await readDist('outlets.json'));
    expect(outlets.length).toBeGreaterThan(0);
    for (const outlet of outlets) {
      expect(Object.keys(outlet).sort()).toEqual([
        'feeds',
        'id',
        'imagePolicy',
        'leaning',
        'name',
        'paywall',
        'reach',
        'site',
      ]);
    }
  });

  it('ships the image policy in outlets.json — the switch and the withdrawn list (ADR-0046)', async () => {
    const outlets = JSON.parse(await readDist('outlets.json')) as Outlet[];
    const byId = new Map(outlets.map((o) => [o.id, o]));
    expect(byId.get('la-croix')!.imagePolicy).toEqual({
      display: 'hidden',
      withdrawn: [],
    });
    expect(byId.get('ouest-france')!.imagePolicy).toEqual({
      display: 'shown',
      withdrawn: ['https://www.exemple.fr/ouest-france/photo-retiree.jpg'],
    });
  });

  it('never publishes the rest of data/ (issue #176)', async () => {
    // The decoys stand in for the real internal files (same names, same
    // shapes), stories/ ships in the fixture as in production — a
    // copy-everything regression fails here. redirects.json is the one
    // forbidden file the fixture lacks: the build consumes it itself
    // (Astro emits the stub pages) and a fixture registry would change
    // the build — the allowlist keeps the raw registry out of dist.
    for (const name of [
      'classifications.json',
      'topics.json',
      'redirects.json',
    ]) {
      await expect(stat(path.join(fixtureDist, name))).rejects.toThrow();
    }
    await expect(stat(path.join(fixtureDist, 'stories'))).rejects.toThrow();
    // Astro ships no root-level JSON of its own, so the whole guarantee
    // in one line: the output root holds exactly the two published files.
    const rootJson = (await readdir(fixtureDist)).filter((name) =>
      name.endsWith('.json'),
    );
    expect(rootJson.sort()).toEqual(['edition.json', 'outlets.json']);
  });
});

describe('the per-Story artifact (ADR-0044, issue #208)', () => {
  it('ships every Story file at its page path, unchanged', async () => {
    const stories = await storyFiles();
    expect(stories.length).toBeGreaterThan(0);
    for (const story of stories) {
      const shipped = JSON.parse(await readDist(storyAddress(story).data));
      expect(shipped).toEqual(story);
    }
  });

  it('ships the Stories the Edition does not carry — a frozen one and the cut tail', async () => {
    // The off-Edition case the app opens by path (issue #208): in no
    // ranked list, still published like its page.
    const carried = new Set(
      [
        ...edition.stories,
        ...edition.feedStories,
        ...edition.latestStories,
      ].map((s) => s.id),
    );
    const offEdition = (await storyFiles()).filter((s) => !carried.has(s.id));
    expect(offEdition.length).toBeGreaterThan(0);
    for (const story of offEdition) {
      expect(JSON.parse(await readDist(storyAddress(story).data)).id).toBe(
        story.id,
      );
    }
  });

  it('publishes a JSON and a Share card exactly where it publishes a page — and nothing else under the day paths', async () => {
    // One publication rule (issue #75's deletion, merges): the JSON, the
    // Share card (ADR-0046) and the HTML page share one path set. And
    // ADR-0003: nothing but Story files and Prisme's own cards — no
    // classifications, topics or teaser text — ships there.
    const stories = await storyFiles();
    const expected = stories
      .flatMap((s) => [storyAddress(s).data, storyAddress(s).card])
      .sort();
    const shipped: string[] = [];
    for (const dir of await readdir(fixtureDist)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dir)) continue;
      for (const entry of await readdir(path.join(fixtureDist, dir), {
        withFileTypes: true,
      })) {
        if (entry.isFile()) shipped.push(`/${dir}/${entry.name}`);
      }
    }
    expect(shipped.sort()).toEqual(expected);
  });

  it('publishes each Story at its domain address — the page and the data the app fetches', async () => {
    // The web half of the address contract (ADR-0043): the app fetches
    // storyAddress(story).data and opens storyAddress(story).page, so
    // the Astro routes ([date]/[slug].astro, [date]/[slug].json.ts) must
    // emit exactly there. A route rename that drifts from the domain
    // address fails here, not in the app.
    for (const story of await storyFiles()) {
      const { page, data } = storyAddress(story);
      const pageFile = path.join(fixtureDist, page, 'index.html');
      expect((await stat(pageFile)).isFile()).toBe(true);
      expect(JSON.parse(await readDist(data)).id).toBe(story.id);
    }
  });
});

describe('the Share card (ADR-0046, issue #239)', () => {
  const site = 'https://leprisme.info';

  it("declares each Story's own card on its page: og:image, twitter:image and the JSON-LD image, sized and described", async () => {
    const outlets = await loadOutlets();
    const outletById = new Map(outlets.map((o) => [o.id, o]));
    const stories = await storyFiles();
    expect(stories.length).toBeGreaterThan(0);
    for (const story of stories) {
      const { page, card } = storyAddress(story);
      const html = await readDist(`${page}index.html`);
      const cardUrl = `${site}${card}`;
      expect(metaContent(html, 'og:image')).toBe(cardUrl);
      expect(metaContent(html, 'og:image:width')).toBe('1200');
      expect(metaContent(html, 'og:image:height')).toBe('630');
      const alt = shareCardAlt({
        title: story.title,
        overview: storyOverview(story, outletById),
        totalOutlets: outlets.length,
      });
      expect(alt).toContain('Couverture : ');
      expect(metaContent(html, 'og:image:alt')).toBe(alt);
      expect(metaContent(html, 'twitter:card')).toBe('summary_large_image');
      expect(metaContent(html, 'twitter:image')).toBe(cardUrl);
      expect(metaContent(html, 'twitter:image:alt')).toBe(alt);
      const article = jsonLdBlocks(html).find(
        (block) => (block as { '@type'?: string })['@type'] === 'NewsArticle',
      ) as { image?: unknown };
      expect(article.image).toEqual([cardUrl]);
    }
  });

  it('ships every card as a valid 1200×630 PNG', async () => {
    for (const story of await storyFiles()) {
      const png = await readFile(
        path.join(fixtureDist, storyAddress(story).card),
      );
      const meta = await sharp(png).metadata();
      expect(meta.format).toBe('png');
      expect(meta.width).toBe(1200);
      expect(meta.height).toBe(630);
      // Decodes whole: a truncated file fails here.
      await sharp(png).raw().toBuffer();
    }
  });

  it('ships the cards nowhere else: no PNG outside the public assets and the bundled ones', async () => {
    const cards = (await storyFiles()).map((s) => storyAddress(s).card);
    const assets = (
      await readdir(path.join(WEB_DIR, 'public'), {
        recursive: true,
      })
    )
      .filter((name) => name.endsWith('.png'))
      .map((name) => `/${name.split(path.sep).join('/')}`);
    // _astro/ holds the bundled source assets (the Outlet logos of the
    // classement page), committed files Vite fingerprints — not cards.
    const pngs = (await distFiles()).filter(
      (f) => f.endsWith('.png') && !f.startsWith('/_astro/'),
    );
    expect(pngs.sort()).toEqual([...cards, ...assets].sort());
  });
});

describe('never copy an Outlet image (ADR-0046, issue #239)', () => {
  const site = 'https://leprisme.info';
  const htmlPages = async () =>
    (await distFiles()).filter((f) => f.endsWith('.html'));

  /** Every image URL a value of a JSON-LD block names. */
  function jsonLdImages(value: unknown): string[] {
    if (Array.isArray(value)) return value.flatMap(jsonLdImages);
    if (value == null || typeof value !== 'object') return [];
    return Object.entries(value).flatMap(([key, v]) => {
      if (['image', 'logo', 'thumbnailUrl'].includes(key)) {
        const urls = (Array.isArray(v) ? v : [v]).map((u) =>
          typeof u === 'string' ? u : (u as { url?: string })?.url,
        );
        return [...urls.filter((u): u is string => !!u), ...jsonLdImages(v)];
      }
      return jsonLdImages(v);
    });
  }

  it('declares no third-party image in any page head — share or search metadata', async () => {
    const pages = await htmlPages();
    expect(pages.length).toBeGreaterThan(0);
    let declared = 0;
    for (const page of pages) {
      const html = await readDist(page);
      const head = html.slice(0, html.indexOf('</head>'));
      const metaImages = [...head.matchAll(/<meta\s[^>]*>/g)]
        .map(([tag]) => tag)
        .filter((tag) =>
          /(?:property|name)="[^"]*image(?!:(?:width|height|alt|type))[^"]*"/.test(
            tag,
          ),
        )
        .map((tag) => decodeAttr(/content="([^"]*)"/.exec(tag)?.[1] ?? ''));
      const linkImages = [...head.matchAll(/<link\s[^>]*>/g)]
        .map(([tag]) => tag)
        .filter((tag) => /rel="(?:image_src|preload)"/.test(tag))
        .map((tag) => decodeAttr(/href="([^"]*)"/.exec(tag)?.[1] ?? ''));
      const urls = [
        ...metaImages,
        ...linkImages,
        ...jsonLdBlocks(head).flatMap(jsonLdImages),
      ];
      for (const url of urls) {
        expect(new URL(url, site).origin, `${page}: ${url}`).toBe(site);
      }
      declared += urls.length;
    }
    expect(declared).toBeGreaterThan(0);
  });

  it('never strips the referrer: no referrerpolicy attribute, no referrer meta', async () => {
    for (const page of await htmlPages()) {
      const html = (await readDist(page)).toLowerCase();
      expect(html, page).not.toContain('referrerpolicy');
      expect(html, page).not.toMatch(/<meta[^>]*name="referrer"/);
    }
  });

  it('loads Outlet images from their exact feed URLs — never through an optimizer', async () => {
    const feedImages = new Set(
      (await storyFiles())
        .flatMap((s) => s.articles)
        .map((a) => a.imageUrl)
        .filter((url): url is string => !!url),
    );
    expect(feedImages.size).toBeGreaterThan(0);
    const seen = new Set<string>();
    for (const page of await htmlPages()) {
      const html = await readDist(page);
      expect(html, page).not.toContain('/_image');
      for (const [tag] of html.matchAll(/<img\s[^>]*>/g)) {
        expect(tag, page).not.toMatch(/\ssrcset=/);
        const src = decodeAttr(/\ssrc="([^"]*)"/.exec(tag)?.[1] ?? '');
        const url = new URL(src, site);
        if (url.origin === site || url.protocol === 'data:') continue;
        // Remote: an Article's own feed image URL, byte for byte.
        expect(feedImages, `${page}: ${src}`).toContain(src);
        seen.add(src);
      }
    }
    // The fixture's photo does show — the rules hold on a real hotlink.
    expect(seen.size).toBeGreaterThan(0);
  });
});
