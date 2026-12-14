import { createHash } from 'node:crypto';
import type { Article, Outlet } from '@prisme/domain';
import { type ParsedFeed, type ParsedItem, parseFeed } from './feeds.ts';
import { COLLECTION_WINDOW_MS } from './liveness.ts';

/**
 * How many of the most recent Articles a latest feed may contribute — a cost
 * knob on classification and grouping, not a Front-page claim (ADR-0008).
 */
export const MAX_LATEST_ARTICLES = 20;

export type Fetcher = (url: string) => Promise<string>;

export interface CollectedArticles {
  articles: Article[];
  /**
   * article id → teaser (ADR-0003, as amended by ADR-0027): the Decision
   * model reads the teaser at classification time; it stays in memory here
   * and in the private gitignored cache — never committed or rendered.
   */
  teasers: Map<string, string>;
  /** Outlets whose feeds could not be fetched or parsed. */
  failures: { outletId: string; feed: string; reason: string }[];
}

/**
 * Fetch every Outlet's feeds and collect the last-24h Articles, marking the
 * Front page — only from a une feed, never inferred (ADR-0008). One failing
 * feed is logged and skipped — it must not fail the collection (issue #3).
 */
export async function collect(
  outlets: Outlet[],
  fetcher: Fetcher,
  now: Date,
): Promise<CollectedArticles> {
  const failures: CollectedArticles['failures'] = [];
  const results = await Promise.all(
    outlets.map((outlet) => collectOutlet(outlet, fetcher, now, failures)),
  );
  const teasers = new Map<string, string>();
  for (const { articles, teasers: outletTeasers } of results) {
    for (const article of articles) {
      const teaser = outletTeasers.get(article.id);
      if (teaser != null && !teasers.has(article.id))
        teasers.set(article.id, teaser);
    }
  }
  return {
    articles: results
      .flatMap((r) => r.articles)
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    teasers,
    failures,
  };
}

async function collectOutlet(
  outlet: Outlet,
  fetcher: Fetcher,
  now: Date,
  failures: CollectedArticles['failures'],
): Promise<{ articles: Article[]; teasers: Map<string, string> }> {
  const teasers = new Map<string, string>();
  const articles: Article[] = [];
  if (outlet.feeds.une) {
    const { items, updatedAt } = await fetchAndParse(
      outlet,
      outlet.feeds.une,
      fetcher,
      failures,
      now,
    );
    const dated = dateUndatedItems(
      outlet,
      outlet.feeds.une,
      items,
      updatedAt,
      now,
      failures,
    );
    for (const item of dated) {
      const article = toArticle(item, outlet, true);
      articles.push(article);
      teasers.set(article.id, item.teaser);
    }
  }
  if (outlet.feeds.latest) {
    const { items, updatedAt } = await fetchAndParse(
      outlet,
      outlet.feeds.latest,
      fetcher,
      failures,
      now,
    );
    const dated = dateUndatedItems(
      outlet,
      outlet.feeds.latest,
      items,
      updatedAt,
      now,
      failures,
    );
    const recent = [...dated]
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .slice(0, MAX_LATEST_ARTICLES);
    for (const item of recent) {
      const article = toArticle(item, outlet, false);
      articles.push(article);
      teasers.set(article.id, item.teaser);
    }
  }
  // An Article can appear in both feeds: keep one, preferring Front-page.
  const byId = new Map<string, Article>();
  for (const article of articles) {
    const kept = byId.get(article.id);
    if (!kept || (!kept.frontPage && article.frontPage))
      byId.set(article.id, article);
  }
  const keptArticles = [...byId.values()].filter(
    (article) =>
      now.getTime() - Date.parse(article.publishedAt) <= COLLECTION_WINDOW_MS,
  );
  const keptIds = new Set(keptArticles.map((a) => a.id));
  const keptTeasers = new Map([...teasers].filter(([id]) => keptIds.has(id)));
  return { articles: keptArticles, teasers: keptTeasers };
}

async function fetchAndParse(
  outlet: Outlet,
  feed: string,
  fetcher: Fetcher,
  failures: CollectedArticles['failures'],
  now: Date,
): Promise<ParsedFeed> {
  try {
    return parseFeed(await fetcher(feed), now);
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : String(reason);
    console.warn(`Feed failed: ${outlet.id} ${feed} — ${message}`);
    failures.push({ outletId: outlet.id, feed, reason: message });
    return { items: [], updatedAt: '' };
  }
}

/**
 * Undated Articles with no date in their URL either (ADR-0007): stamp them
 * with the collection instant while the feed itself is fresh; once the feed
 * is stale, that stamp would freeze old headlines into the Edition, so
 * drop them.
 */
function dateUndatedItems(
  outlet: Outlet,
  feed: string,
  items: ParsedItem[],
  updatedAt: string,
  now: Date,
  failures: CollectedArticles['failures'],
): ParsedItem[] {
  const fresh =
    updatedAt !== '' &&
    now.getTime() - Date.parse(updatedAt) <= COLLECTION_WINDOW_MS;
  const undated = items.filter((item) => item.publishedAt === '').length;
  if (undated === 0) return items;
  if (!fresh) {
    failures.push({
      outletId: outlet.id,
      feed,
      reason: `Stale feed (${updatedAt || 'no build date'}): ${undated} undated article(s) dropped`,
    });
    return items.filter((item) => item.publishedAt !== '');
  }
  return items.map((item) =>
    item.publishedAt !== ''
      ? item
      : {
          ...item,
          publishedAt: now.toISOString(),
          datedAtCollection: true as const,
        },
  );
}

function toArticle(
  item: ParsedItem,
  outlet: Outlet,
  frontPage: boolean,
): Article {
  return {
    id: articleId(item.url),
    outletId: outlet.id,
    headline: item.headline,
    url: item.url,
    publishedAt: item.publishedAt,
    imageUrl: item.imageUrl,
    ...(item.photoCredit ? { photoCredit: item.photoCredit } : {}),
    frontPage,
    ...(item.datedAtCollection ? { datedAtCollection: true as const } : {}),
  };
}

/** Stable across editions: a hash of the canonical URL. */
export function articleId(url: string): string {
  return createHash('sha1').update(url).digest('hex').slice(0, 12);
}

/**
 * Per-outlet contribution line for the build log (issue #35): an Outlet whose
 * feed fails degrades silently (#3) — without this line, an Outlet contributing
 * zero Articles across builds is invisible in CI, where `pnpm verify` never runs.
 */
export function contributionSummary(
  outlets: Outlet[],
  articles: Article[],
): { counts: Array<[string, number]>; zero: string[] } {
  const totals = new Map(outlets.map((o) => [o.id, 0]));
  for (const article of articles) {
    const count = totals.get(article.outletId);
    if (count != null) totals.set(article.outletId, count + 1);
  }
  const zero: string[] = [];
  const counts: Array<[string, number]> = outlets.map((o) => {
    const count = totals.get(o.id) ?? 0;
    if (count === 0) zero.push(o.id);
    return [o.id, count];
  });
  return { counts, zero };
}
