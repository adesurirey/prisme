import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Edition, Outlet, Story } from '@prisme/domain';
import { parseOutletsFile, parseStoryFile } from '@prisme/domain';

/**
 * data/ lives at the repo root (ADR-0002: the git repo is the database).
 * The pipeline writes it; Astro reads it at build time. Works both when the
 * build runs from the workspace root and from web/.
 *
 * PRISME_DATA_DIR (test infrastructure): an absolute path to a fixture
 * dataset that replaces the repo's data/ for one build — the build-output
 * tests (build-output.test.ts) point it at web/test-data so they assert on
 * a committed, deterministic Edition instead of the hourly-changing
 * archive. Unset in every real build: the site always reads data/.
 */
function dataCandidates(relative: string): string[] {
  const override = process.env.PRISME_DATA_DIR;
  if (override != null) return [path.resolve(override, relative)];
  return ['data', path.join('..', 'data')].map((candidate) =>
    path.resolve(process.cwd(), candidate, relative),
  );
}

async function readDataFile(relative: string): Promise<string> {
  const candidates = dataCandidates(relative);
  for (const candidate of candidates) {
    try {
      return await readFile(candidate, 'utf8');
    } catch {
      // Try the next candidate.
    }
  }
  throw new Error(
    `data file not found: ${relative} (looked in ${candidates.join(', ')})`,
  );
}

export async function loadEdition(): Promise<Edition> {
  return JSON.parse(await readDataFile('edition.json'));
}

/**
 * The Brûlant window of the Edition artifact (ADR-0036, extended and
 * renamed by ADR-0041): every Story with an Article in the rolling
 * last 24 hours, re-ranked by the double-decay feed key
 * (rankStoriesFeed) and capped at 25 by the pipeline (ADR-0038). The
 * pipeline always writes the key; the reader requires it.
 */
export async function loadFeedStories(): Promise<Story[]> {
  const edition = await loadEdition();
  return edition.feedStories;
}

/**
 * The Nouveau window of the Edition artifact (ADR-0029, widened by
 * ADR-0040): every Story founded within the rolling last 24 hours,
 * ranked latest-first, uncapped. The pipeline always writes the key;
 * the reader requires it.
 */
export async function loadLatestStories(): Promise<Story[]> {
  const edition = await loadEdition();
  return edition.latestStories;
}

/**
 * Every Story file on disk — live, below the Edition cut, and frozen (issue
 * #6 / ADR-0005): the files are the record (ADR-0002), and every one of them
 * has a page. A malformed or unreadable file is skipped with a warning, never
 * fatal: the rest of the archive stays usable.
 */
export async function loadAllStoryFiles(): Promise<Story[]> {
  for (const dir of dataCandidates('stories')) {
    let names: string[];
    try {
      names = (await readdir(dir)).filter((name) => name.endsWith('.json'));
    } catch {
      continue;
    }
    const stories: Story[] = [];
    for (const name of names) {
      try {
        const raw = JSON.parse(await readFile(path.join(dir, name), 'utf8'));
        const story = parseStoryFile(raw, name);
        if (story != null) stories.push(story);
      } catch {
        console.warn(`Skipping unreadable story file: ${name}`);
      }
    }
    return stories;
  }
  return [];
}

/**
 * The one publication rule for Story files (issue #208, ADR-0044): every
 * Story file yields a page at /<storyDay>/<slug>/, a sibling
 * /<storyDay>/<slug>.json and its Share card /<storyDay>/<slug>.png
 * (ADR-0046). The three routes build their static paths from this single
 * list, so the page, the JSON and the card appear and disappear together —
 * the never-in-Edition deletion (issue #75) and merges prune all three.
 *
 * The paths are the Story's address (`storyAddress`, @prisme/domain): the
 * route files `[date]/[slug]` turn these params into its `page`, `data`
 * and `card`, and build-output.test.ts pins that the build emits exactly there — the
 * paths the app fetches (ADR-0043).
 */
export async function storyStaticPaths() {
  const stories = await loadAllStoryFiles();
  return stories.map((story) => ({
    params: { date: story.storyDay, slug: story.slug },
    props: { story },
  }));
}

/**
 * The Outlets the pages render with: the published Outlets file
 * (`outlets.json`), the very file the app reads (ADR-0043) — so the site and
 * the app apply one image policy, from one file (ADR-0046). This supersedes
 * issue #2's choice that the site read the typed config directly and not
 * depend on the data/ snapshot for Outlets: the pipeline writes the file
 * from the config on every run, before every build.
 *
 * A missing or invalid file fails the build: there is no fallback to the
 * config. (The config itself still feeds the pages that render its
 * evidence — the classement and méthode pages import it.)
 */
export async function loadOutlets(): Promise<Outlet[]> {
  return parseOutletsFile(JSON.parse(await readDataFile('outlets.json')));
}

export async function loadStory(slug: string): Promise<Story | undefined> {
  try {
    return (
      parseStoryFile(
        JSON.parse(await readDataFile(`stories/${slug}.json`)),
        `${slug}.json`,
      ) ?? undefined
    );
  } catch {
    return undefined;
  }
}

/** Link helper for the GitHub Pages base path. */
export function withBase(p: string): string {
  return `${import.meta.env.BASE_URL.replace(/\/$/, '')}${p}`;
}
