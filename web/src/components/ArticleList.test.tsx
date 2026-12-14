// @vitest-environment jsdom

import type { Article, Outlet } from '@prisme/domain';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import ArticleList, { articleListProps } from './ArticleList';

afterEach(cleanup);

const OUTLETS: Outlet[] = [
  {
    id: 'libe',
    name: 'Libération',
    leaning: 'gauche',
    paywall: 'partial',
    site: 'https://www.liberation.fr',
    feeds: {},
    reach: {
      value: 1000000,
      unit: 'visits',
      source: 'test',
      asOf: '2026-08',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
  },
  {
    id: 'monde',
    name: 'Le Monde',
    leaning: 'centre',
    paywall: 'full',
    site: 'https://www.lemonde.fr',
    feeds: {},
    reach: {
      value: 1000000,
      unit: 'visits',
      source: 'test',
      asOf: '2026-08',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
  },
];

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

describe('ArticleList', () => {
  it('shows each row with its Paris date and no toggle without follow-ups', () => {
    // 12:00 UTC = 14:00 in Paris.
    render(
      <ArticleList
        articles={[article('a1', 'libe', '2026-10-07T12:00:00Z')]}
        outlets={OUTLETS}
      />,
    );
    expect(screen.getByText('Libération')).toBeTruthy();
    expect(screen.getByText('7 oct., 14:00')).toBeTruthy();
    expect(screen.getByText('Titre a1')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('sorts the flat list newest first across outlets', () => {
    render(
      <ArticleList
        articles={[
          article('a1', 'libe', '2026-10-07T08:00:00Z'),
          article('b1', 'monde', '2026-10-07T14:00:00Z'),
          article('b2', 'monde', '2026-10-07T09:00:00Z'),
          article('a2', 'libe', '2026-10-07T10:00:00Z'),
        ]}
        outlets={OUTLETS}
      />,
    );
    const headlines = screen
      .getAllByText(/^Titre /)
      .map((el) => el.textContent);
    // Every row is present, in recency order; the follow-ups (a2, b2) are
    // hidden in the DOM but still rendered.
    expect(headlines).toEqual(['Titre b1', 'Titre b2', 'Titre a2', 'Titre a1']);
    expect(
      (screen.getByText('Titre b2').closest('li') as HTMLLIElement).hidden,
    ).toBe(true);
  });

  it('prerenders follow-ups hidden behind their own row’s toggle, reveals, and collapses back', () => {
    render(
      <ArticleList
        articles={[
          article('a1', 'libe', '2026-10-07T14:00:00Z'),
          article('a2', 'libe', '2026-10-07T09:00:00Z'),
          article('a3', 'libe', '2026-10-07T08:00:00Z'),
        ]}
        outlets={OUTLETS}
      />,
    );
    const button = screen.getByRole('button', {
      name: '+2 autres de Libération',
    });
    const followUps = screen.getByText('Titre a2').closest('li')!;
    expect((followUps as HTMLLIElement).hidden).toBe(true);

    fireEvent.click(button);
    expect((followUps as HTMLLIElement).hidden).toBe(false);
    expect(
      screen.getByRole('button', { name: 'Replier Libération' }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Replier Libération' }));
    expect((followUps as HTMLLIElement).hidden).toBe(true);
    expect(
      screen.getByRole('button', {
        name: '+2 autres de Libération',
      }),
    ).toBeTruthy();
  });

  it('uses the singular for a single follow-up', () => {
    render(
      <ArticleList
        articles={[
          article('a1', 'libe', '2026-10-07T14:00:00Z'),
          article('a2', 'libe', '2026-10-07T09:00:00Z'),
        ]}
        outlets={OUTLETS}
      />,
    );
    expect(
      screen.getByRole('button', {
        name: '+1 autre de Libération',
      }),
    ).toBeTruthy();
  });

  it('shows the headline even when it repeats the Story title', () => {
    render(
      <ArticleList
        articles={[
          {
            ...article('a1', 'libe', '2026-10-07T12:00:00Z'),
            headline: 'Le sujet',
          },
        ]}
        outlets={OUTLETS}
      />,
    );
    expect(screen.getByText('Le sujet')).toBeTruthy();
  });

  it("draws the image rule's answer: a Withdrawn image or a hidden Outlet's shows the placeholder", () => {
    const outlets: Outlet[] = [
      { ...OUTLETS[0]!, imagePolicy: { display: 'hidden', withdrawn: [] } },
      {
        ...OUTLETS[1]!,
        imagePolicy: {
          display: 'shown',
          withdrawn: ['https://img.example/withdrawn.jpg'],
        },
      },
    ];
    const { container } = render(
      <ArticleList
        {...articleListProps(
          [
            {
              ...article('a1', 'libe', '2026-10-07T14:00:00Z'),
              imageUrl: 'https://img.example/hidden.jpg',
            },
            {
              ...article('b1', 'monde', '2026-10-07T13:00:00Z'),
              imageUrl: 'https://img.example/withdrawn.jpg',
            },
            {
              ...article('c1', 'monde', '2026-10-07T15:00:00Z'),
              imageUrl: 'https://img.example/shown.jpg',
            },
          ],
          outlets,
        )}
      />,
    );
    // Every headline stays; only Le Monde's other photo is requested.
    expect(screen.getByText('Titre a1')).toBeTruthy();
    expect(screen.getByText('Titre b1')).toBeTruthy();
    expect(
      [...container.querySelectorAll('img')].map((img) => img.src),
    ).toEqual(['https://img.example/shown.jpg']);
  });
});

describe('articleListProps', () => {
  it('ships no refused image URL and no image policy in the island props', () => {
    const outlets: Outlet[] = [
      { ...OUTLETS[0]!, imagePolicy: { display: 'hidden', withdrawn: [] } },
      {
        ...OUTLETS[1]!,
        imagePolicy: {
          display: 'shown',
          withdrawn: ['https://img.example/withdrawn.jpg'],
        },
      },
    ];
    const props = articleListProps(
      [
        {
          ...article('a1', 'libe', '2026-10-07T14:00:00Z'),
          imageUrl: 'https://img.example/hidden.jpg',
        },
        {
          ...article('b1', 'monde', '2026-10-07T13:00:00Z'),
          imageUrl: 'https://img.example/withdrawn.jpg',
        },
        {
          ...article('c1', 'monde', '2026-10-07T15:00:00Z'),
          imageUrl: 'https://img.example/shown.jpg',
        },
        {
          ...article('d1', 'gone', '2026-10-07T15:00:00Z'),
          imageUrl: 'https://img.example/unknown.jpg',
        },
      ],
      outlets,
    );
    const serialized = JSON.stringify(props);
    for (const refused of ['hidden', 'withdrawn', 'unknown'])
      expect(serialized).not.toContain(`img.example/${refused}.jpg`);
    expect(serialized).not.toContain('imagePolicy');
    expect(props.articles.map((a) => a.image?.url)).toEqual([
      undefined,
      undefined,
      'https://img.example/shown.jpg',
      undefined,
    ]);
  });
});
