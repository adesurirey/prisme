import type { Article, Outlet } from '@prisme/domain';
import { fireEvent, render, screen } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

import fixtureOutlets from '@/data/__fixtures__/outlets.json';

import { ArticleHeading, ArticleList } from './ArticleList';

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(async () => ({ type: 'cancel' })),
}));

jest.mock(
  'react-native-reanimated',
  () => require('@/test/reanimated-mock').reanimatedMock,
);

const outlets = (fixtureOutlets as Outlet[]).map((o) =>
  o.id === 'le-monde' ? ({ ...o, paywall: 'full' } as Outlet) : o,
);
const outletsById = new Map(outlets.map((o) => [o.id, o]));

const article = (id: string, outletId: string, publishedAt: string): Article =>
  ({
    id,
    outletId,
    publishedAt,
    kind: 'news',
    headline: `Titre ${id}`,
    url: `https://example.org/${id}`,
  }) as Article;

const articles = [
  article('m1', 'le-monde', '2026-11-10T09:00:00Z'),
  article('o1', 'lobs', '2026-11-10T10:00:00Z'),
  article('m2', 'le-monde', '2026-11-10T11:00:00Z'),
  article('m3', 'le-monde', '2026-11-10T08:00:00Z'),
];

describe('the Article heading (issue #223)', () => {
  test('plurals', async () => {
    await render(<ArticleHeading articles={articles} />);
    expect(screen.getByText('4 articles')).toBeTruthy();
    expect(screen.getByRole('header').props.children[1]).toBe(' de 2 médias');
  });

  test('singular', async () => {
    await render(<ArticleHeading articles={[articles[0]!]} />);
    expect(screen.getByText('1 article')).toBeTruthy();
    expect(screen.getByRole('header').props.children[1]).toBe(' de 1 média');
  });
});

describe('the Article list (issue #223)', () => {
  const list = () =>
    render(<ArticleList articles={articles} outletsById={outletsById} />);

  test('every row photo carries the site origin as Referer, the feed URL untouched (#240)', async () => {
    const photo = (id: string, outletId: string, at: string) => ({
      ...article(id, outletId, at),
      imageUrl: `https://img.example/${id}.jpg`,
    });
    await render(
      <ArticleList
        articles={[
          photo('m2', 'le-monde', '2026-11-10T11:00:00Z'),
          photo('o1', 'lobs', '2026-11-10T10:00:00Z'),
        ]}
        outletsById={outletsById}
      />,
    );

    expect(
      screen.getAllByTestId('story-image').map((i) => i.props.source[0]),
    ).toEqual([
      {
        uri: 'https://img.example/m2.jpg',
        headers: { Referer: 'https://leprisme.info/' },
      },
      {
        uri: 'https://img.example/o1.jpg',
        headers: { Referer: 'https://leprisme.info/' },
      },
    ]);
  });

  test('one row per Outlet, freshest first, the others disclosed', async () => {
    await list();
    expect(
      screen.getAllByRole('link').map((l) => l.props.accessibilityLabel),
    ).toHaveLength(2);
    expect(screen.getByText('Titre m2')).toBeTruthy();
    expect(screen.getByText('Titre o1')).toBeTruthy();
    expect(screen.queryByText('Titre m1')).toBeNull();
    expect(screen.queryByText('Titre m3')).toBeNull();
    expect(
      screen.getByRole('button', { name: '+2 autres de Le Monde' }),
    ).toBeTruthy();
  });

  test('the disclosure opens, closes and reveals the follow-ups', async () => {
    await list();
    expect(
      screen.getByRole('button', { name: /autres de/ }).props
        .accessibilityState,
    ).toEqual({ expanded: false });
    await fireEvent.press(screen.getByRole('button', { name: /autres de/ }));
    expect(
      screen.getByRole('button', { name: 'Replier Le Monde' }).props
        .accessibilityState,
    ).toEqual({ expanded: true });
    expect(screen.getByText('Titre m1')).toBeTruthy();
    expect(screen.getByText('Titre m3')).toBeTruthy();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Replier Le Monde' }),
    );
    expect(screen.queryByText('Titre m1')).toBeNull();
  });

  test('the paywall chip shows for full only', async () => {
    await list();
    // Le Monde (full) has one; L'Obs (partial) does not.
    expect(screen.getAllByText('Abonnement')).toHaveLength(1);
    expect(
      screen.getByRole('link', { name: /Le Monde.*abonnement/ }),
    ).toBeTruthy();
  });

  test('a tap opens the Article in the in-app browser', async () => {
    await list();
    await fireEvent.press(screen.getByRole('link', { name: /Titre o1/ }));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      'https://example.org/o1',
      expect.objectContaining({ toolbarColor: expect.any(String) }),
    );
  });

  test('falls back to the system when the browser fails', async () => {
    (WebBrowser.openBrowserAsync as jest.Mock).mockRejectedValueOnce(
      new Error('no browser'),
    );
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    try {
      await list();
      await fireEvent.press(screen.getByRole('link', { name: /Titre o1/ }));
      await new Promise((r) => setTimeout(r, 0));
      expect(open).toHaveBeenCalledWith('https://example.org/o1');
    } finally {
      open.mockRestore();
    }
  });

  test('a row whose Outlet is not in the config draws the placeholder, never its image', async () => {
    await render(
      <ArticleList
        articles={[
          {
            ...article('k1', 'lobs', '2026-11-10T09:00:00Z'),
            imageUrl: 'https://img.example/known.jpg',
          },
          {
            ...article('g1', 'gone', '2026-11-10T10:00:00Z'),
            imageUrl: 'https://img.example/unknown.jpg',
          },
        ]}
        outletsById={outletsById}
      />,
    );
    expect(screen.getByText('Titre g1')).toBeTruthy();
    // Only the known Outlet's image is requested.
    expect(
      screen.getAllByTestId('story-image').map((i) => i.props.source[0].uri),
    ).toEqual(['https://img.example/known.jpg']);
  });
});
