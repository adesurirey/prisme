import { describe, expect, it } from 'vitest';
import type { Article } from './index.ts';
import {
  defaultSummaryGroup,
  groupArticlesByOutlet,
  NOT_COVERED_LABELS,
  summaryBullets,
} from './prism.ts';

/** Minimal Articles: id, outletId, publishedAt is all the grouping reads. */
function article(id: string, outletId: string, publishedAt: string): Article {
  return {
    id,
    outletId,
    headline: `Titre ${id}`,
    url: `https://example.com/${id}`,
    publishedAt,
    frontPage: false,
  };
}

const ids = (articles: Article[]) => articles.map((a) => a.id);

describe('groupArticlesByOutlet (issue #223)', () => {
  it('one group per Outlet, headed by its freshest Article, in recency order', () => {
    const groups = groupArticlesByOutlet([
      article('a1', 'a', '2026-11-10T08:00:00Z'),
      article('b1', 'b', '2026-11-10T10:00:00Z'),
      article('a2', 'a', '2026-11-10T12:00:00Z'),
      article('c1', 'c', '2026-11-10T09:00:00Z'),
    ]);
    expect(groups.map((g) => g.article.id)).toEqual(['a2', 'b1', 'c1']);
  });

  it("the Outlet's other Articles follow, newest first", () => {
    const groups = groupArticlesByOutlet([
      article('a1', 'libe', '2026-10-07T14:00:00Z'),
      article('a2', 'libe', '2026-10-07T09:00:00Z'),
      article('a3', 'figaro', '2026-10-07T15:00:00Z'),
      article('a4', 'figaro', '2026-10-07T08:00:00Z'),
      article('a5', 'figaro', '2026-10-07T07:00:00Z'),
      article('a6', 'humanite', '2026-10-07T10:00:00Z'),
    ]);
    expect(
      groups.map((g) => [g.article.id, ids(g.followUps)] as const),
    ).toEqual([
      ['a3', ['a4', 'a5']],
      ['a1', ['a2']],
      ['a6', []],
    ]);
  });

  it('ties break by id, like newestFirst, whatever the input order', () => {
    const t = '2026-10-07T14:00:00Z';
    for (const input of [
      [article('b', 'libe', t), article('a', 'libe', t)],
      [article('a', 'libe', t), article('b', 'libe', t)],
    ]) {
      const [group] = groupArticlesByOutlet(input);
      expect(group!.article.id).toBe('a');
      expect(ids(group!.followUps)).toEqual(['b']);
    }
  });

  it('no Articles: no groups', () => {
    expect(groupArticlesByOutlet([])).toEqual([]);
  });

  it('does not mutate its input', () => {
    const input = [
      article('a1', 'a', '2026-11-10T08:00:00Z'),
      article('a2', 'a', '2026-11-10T10:00:00Z'),
    ];
    groupArticlesByOutlet(input);
    expect(ids(input)).toEqual(['a1', 'a2']);
  });
});

describe('defaultSummaryGroup (issue #7, #222)', () => {
  const covered = { gauche: 2, centre: 1, droite: 1 };

  it('Centre when it has a Summary', () => {
    expect(
      defaultSummaryGroup(covered, {
        gauche: ['g'],
        centre: ['c'],
        droite: ['d'],
      }),
    ).toBe('centre');
  });

  it('without a centre Summary: the first group with Coverage', () => {
    expect(defaultSummaryGroup(covered, { gauche: ['g'] })).toBe('gauche');
    expect(
      defaultSummaryGroup(
        { gauche: 0, centre: 0, droite: 2 },
        { droite: ['d'] },
      ),
    ).toBe('droite');
    // An empty centre list is no Summary.
    expect(
      defaultSummaryGroup({ gauche: 0, centre: 1, droite: 2 }, { centre: [] }),
    ).toBe('centre');
    expect(
      defaultSummaryGroup({ gauche: 0, centre: 0, droite: 2 }, { centre: [] }),
    ).toBe('droite');
  });

  it('no Coverage at all: Gauche', () => {
    expect(
      defaultSummaryGroup({ gauche: 0, centre: 0, droite: 0 }, undefined),
    ).toBe('gauche');
  });
});

describe('summaryBullets', () => {
  it('empty or missing bullets read as none', () => {
    expect(summaryBullets({ gauche: [] }, 'gauche')).toBeUndefined();
    expect(summaryBullets(undefined, 'gauche')).toBeUndefined();
    expect(summaryBullets({ gauche: ['a'] }, 'gauche')).toEqual(['a']);
  });
});

describe('NOT_COVERED_LABELS', () => {
  it('names each Coverage group with its French article', () => {
    expect(NOT_COVERED_LABELS).toEqual({
      gauche: 'Non couvert par la gauche',
      centre: 'Non couvert par le centre',
      droite: 'Non couvert par la droite',
    });
  });
});
