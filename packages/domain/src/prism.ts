import { type CoverageGroup, coverageOrder, newestFirst } from './coverage.ts';
import type { Article, StorySummaries } from './index.ts';

/**
 * The Prism's reading rules on the Story page — what the web's
 * ArticleList and PrismTabs and the app's story screen lay out, never
 * re-derive: how the Articles group per Outlet, which Coverage group's
 * Summary opens first, and what an uncovered group's panel says.
 */

/** One Outlet's Articles on the Story page: its freshest Article, and
 *  the rest as follow-ups behind a disclosure row. */
export interface OutletArticles<A extends Article = Article> {
  /** The Outlet's freshest Article — its place in the recency order. */
  article: A;
  /** The Outlet's other Articles, newest first; never top-level rows. */
  followUps: A[];
}

/**
 * The Story page's Article list (issues #27, #223): newest first, ties by
 * id (newestFirst), one group per Outlet in the order of its freshest
 * Article. Generic so a surface can group Articles it has already
 * prepared for display (the web list's, image rule applied).
 */
export function groupArticlesByOutlet<A extends Article>(
  articles: A[],
): OutletArticles<A>[] {
  const groups = new Map<string, OutletArticles<A>>();
  for (const article of [...articles].sort(newestFirst)) {
    const group = groups.get(article.outletId);
    if (group == null) groups.set(article.outletId, { article, followUps: [] });
    else group.followUps.push(article);
  }
  return [...groups.values()];
}

/** A Coverage group's stored Summary bullets — empty or missing reads as
 *  none (« Résumé indisponible »). */
export function summaryBullets(
  summaries: StorySummaries | undefined,
  group: CoverageGroup,
): string[] | undefined {
  const stored = summaries?.[group];
  return stored != null && stored.length > 0 ? stored : undefined;
}

/**
 * The Summary tab that opens first: Centre when it has a Summary, else the
 * first Coverage group that covers the Story, else Gauche.
 */
export function defaultSummaryGroup(
  counts: Record<CoverageGroup, number>,
  summaries: StorySummaries | undefined,
): CoverageGroup {
  if (summaryBullets(summaries, 'centre') != null) return 'centre';
  return coverageOrder.find((group) => counts[group] > 0) ?? 'gauche';
}

/** « Non couvert par … » for a Coverage group with zero Coverage — derived,
 *  never stored (ADR-0006); each group with its French article. */
export const NOT_COVERED_LABELS: Record<CoverageGroup, string> = {
  gauche: 'Non couvert par la gauche',
  centre: 'Non couvert par le centre',
  droite: 'Non couvert par la droite',
};
