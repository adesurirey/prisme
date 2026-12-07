/**
 * The Story page's Article list grouping (issue #223, the web's
 * ArticleList): newest first (ties by id), one group per Outlet — its
 * freshest Article keeps its place in the recency order and carries the
 * Outlet's other Articles as follow-ups, hidden behind a disclosure row.
 */

import { type Article, newestFirst } from '@prisme/domain';

export type ArticleGroup = { article: Article; followUps: Article[] };

export function groupArticles(articles: Article[]): ArticleGroup[] {
  const sorted = [...articles].sort(newestFirst);
  const groups = new Map<string, ArticleGroup>();
  for (const article of sorted) {
    const group = groups.get(article.outletId);
    if (group == null) groups.set(article.outletId, { article, followUps: [] });
    else group.followUps.push(article);
  }
  return [...groups.values()];
}
