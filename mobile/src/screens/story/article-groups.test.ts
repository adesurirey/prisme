import type { Article } from '@prisme/domain';

import { groupArticles } from './article-groups';

const article = (id: string, outletId: string, publishedAt: string) =>
  ({ id, outletId, publishedAt }) as Article;

describe('groupArticles (issue #223)', () => {
  test('one row per Outlet, its freshest Article, in recency order', () => {
    const groups = groupArticles([
      article('a1', 'a', '2026-11-10T08:00:00Z'),
      article('b1', 'b', '2026-11-10T10:00:00Z'),
      article('a2', 'a', '2026-11-10T12:00:00Z'),
      article('c1', 'c', '2026-11-10T09:00:00Z'),
    ]);
    expect(groups.map((g) => g.article.id)).toEqual(['a2', 'b1', 'c1']);
  });

  test('the other Articles of the Outlet follow, newest first', () => {
    const groups = groupArticles([
      article('a1', 'a', '2026-11-10T08:00:00Z'),
      article('a3', 'a', '2026-11-10T12:00:00Z'),
      article('a2', 'a', '2026-11-10T10:00:00Z'),
      article('b1', 'b', '2026-11-10T09:00:00Z'),
    ]);
    expect(groups[0]!.followUps.map((a) => a.id)).toEqual(['a2', 'a1']);
    expect(groups[1]!.followUps).toEqual([]);
  });

  test('ties break by id, whatever the input order', () => {
    const t = '2026-11-10T08:00:00Z';
    const forward = groupArticles([article('x', 'a', t), article('y', 'a', t)]);
    const backward = groupArticles([
      article('y', 'a', t),
      article('x', 'a', t),
    ]);
    expect(forward.map((g) => g.article.id)).toEqual(
      backward.map((g) => g.article.id),
    );
    expect(forward[0]!.followUps.map((a) => a.id)).toEqual(
      backward[0]!.followUps.map((a) => a.id),
    );
  });

  test('does not mutate its input', () => {
    const input = [
      article('a1', 'a', '2026-11-10T08:00:00Z'),
      article('a2', 'a', '2026-11-10T10:00:00Z'),
    ];
    groupArticles(input);
    expect(input.map((a) => a.id)).toEqual(['a1', 'a2']);
  });
});
