import {
  type Edition,
  type Outlet,
  READ_BASELINE_KEY,
  type Story,
} from '@prisme/domain';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native';
import { File } from 'expo-file-system';
import { BackHandler, FlatList, Platform, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { mockDrawerMethods } from '@/chrome/drawer-layout.mock';
import { mockPagerMethods } from '@/chrome/pager-view.mock';
import fixtureEdition from '@/data/__fixtures__/edition.json';
import fixtureOutlets from '@/data/__fixtures__/outlets.json';
import { EditionProvider } from '@/data/edition';
import type { EditionClient, EditionSnapshot } from '@/data/edition-client';
import { editionCacheDirectory } from '@/data/runtime';
import { ModeProvider } from '@/mode/mode';
import {
  ReadBaselineProvider,
  type ReadBaselineStorage,
  useReadBaseline,
} from '@/trending/read-baseline';
import { Home } from './index';

// The offline proof (issue #179): the disk cache seeded with the fixture,
// the network down — the app still renders the Edition.
const realFetch = globalThis.fetch;

// The 5a navigation seam: a row tap pushes the story's web path (#195, #204).
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

// The header's mode pill pulls the native sheet and haptics (issue #196).
jest.mock('@lodev09/react-native-true-sheet', () => ({
  TrueSheet: require('@/chrome/true-sheet.mock').MockTrueSheet,
}));

// The flip animation is Reanimated; Jest gets its mock (issue #196).
jest.mock(
  'react-native-reanimated',
  () => require('@/test/reanimated-mock').reanimatedMock,
);

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
}));

beforeAll(async () => {
  const dir = editionCacheDirectory();
  dir.create({ intermediates: true, idempotent: true });
  await new File(dir, 'edition.json').write(JSON.stringify(fixtureEdition));
  await new File(dir, 'edition.json.etag').write('"v1"');
  await new File(dir, 'outlets.json').write(JSON.stringify(fixtureOutlets));
  await new File(dir, 'outlets.json.etag').write('"o1"');

  globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline'));
});

afterAll(() => {
  globalThis.fetch = realFetch;
});

// The home renders the chrome (issue #196): the mode pill needs the
// ModeProvider, the bar the safe-area insets.
function renderHome(client?: EditionClient, baseline?: ReadBaselineStorage) {
  return render(
    <ModeProvider>
      <ReadBaselineProvider {...(baseline != null && { storage: baseline })}>
        <SafeAreaProvider
          initialMetrics={{
            insets: { top: 59, bottom: 34, left: 0, right: 0 },
            frame: { x: 0, y: 0, width: 393, height: 852 },
          }}
        >
          <EditionProvider client={client}>
            <Home />
          </EditionProvider>
        </SafeAreaProvider>
      </ReadBaselineProvider>
    </ModeProvider>,
  );
}

describe('Home', () => {
  it('renders the fixture Edition from the disk cache with no network', async () => {
    await renderHome();

    expect(screen.getByText('À la une')).toBeTruthy();
    // The honesty stamp: the cached artifact's own builtAt, in Paris time.
    expect(await screen.findByText('Dernier point à 14h')).toBeTruthy();
    expect(
      screen.getByText("Le budget 2027 arrive en commission à l'Assemblée"),
    ).toBeTruthy();
    expect(
      screen.getByText('Le cyclone Veda approche des Antilles françaises'),
    ).toBeTruthy();
  });

  it('clears the header by what it measured, not by a constant (#203)', async () => {
    await renderHome();
    await screen.findByText('Dernier point à 14h');

    const padding = () =>
      StyleSheet.flatten(
        screen.getByTestId('stories-brulant').props.contentContainerStyle,
      );
    // iOS: the clearance is an inset (the pull spinner lands below the
    // header), not padding.
    const inset = () =>
      screen.getByTestId('stories-brulant').props.contentInset;
    expect(padding().paddingTop).toBe(0);
    // Default text size: the old geometry, nothing moves.
    expect(inset().top).toBe(59 + 0 + 50 + 12);
    expect(padding().paddingBottom).toBe(34 + 72);

    // Largest text size: the title block outgrows its default.
    await fireEvent(screen.getByTestId('title-block'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 150 } },
    });
    expect(inset().top).toBe(59 + 0 + 150 + 12);
  });

  it('keeps the rendered Edition when pull-to-refresh fails offline', async () => {
    await renderHome();

    await screen.findByText('Dernier point à 14h');
    fireEvent(screen.getByTestId('stories-brulant'), 'refresh');
    await waitFor(() =>
      expect(
        screen.getByText("Le budget 2027 arrive en commission à l'Assemblée"),
      ).toBeTruthy(),
    );
    expect(screen.getByText('Dernier point à 14h')).toBeTruthy();
  });

  it('pushes the web path of the story when a Brûlant card is tapped (#195, #204)', async () => {
    await renderHome();

    fireEvent.press(
      screen.getAllByRole('button', {
        name: /^Le budget 2027 arrive en commission à l'Assemblée\./,
      })[0],
    );
    expect(mockPush).toHaveBeenCalledWith(
      '/2026-11-10/budget-2027-en-commission/',
    );
  });

  // The row order, read from the rendered titles (issue #197): the
  // fixture's Brûlant/Top pool and its Nouveau pool differ in order only.
  function rowOrder(): string[] {
    return screen
      .getAllByText(/^(Le budget 2027|Le cyclone Veda)/)
      .map((title) =>
        title.props.children.startsWith('Le budget') ? 'budget' : 'cyclone',
      );
  }

  it('floats the switcher with Brûlant selected at launch (#197)', async () => {
    await renderHome();

    await screen.findByText('Dernier point à 14h');
    expect(rowOrder()).toEqual(['budget', 'cyclone']);
    expect(
      screen.getByTestId('sort-segment-1').props.accessibilityState,
    ).toEqual({ selected: true });
  });

  it('keeps one shared « À la une » block across sorts (#197)', async () => {
    await renderHome();
    await screen.findByText('Dernier point à 14h');

    // The title is not per-page content anymore: one instance, above
    // the pager, untouched by a sort switch.
    expect(screen.getAllByText('À la une')).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('sort-segment-2'));
    expect(screen.getAllByText('À la une')).toHaveLength(1);
    expect(screen.getByText('Dernier point à 14h')).toBeTruthy();
  });

  it('tapping a sort swaps the rows in place (#197)', async () => {
    await renderHome();
    await screen.findByText('Dernier point à 14h');

    await fireEvent.press(screen.getByTestId('sort-segment-2'));
    // Nouveau — pure chronology: the fixture's latestStories order.
    expect(rowOrder()).toEqual(['cyclone', 'budget']);

    await fireEvent.press(screen.getByTestId('sort-segment-0'));
    // Top — the fixture's stories pool: budget back on top.
    expect(rowOrder()).toEqual(['budget', 'cyclone']);
  });

  it('lands the switched list at its top (#197)', async () => {
    const scrollToOffset = jest.spyOn(FlatList.prototype, 'scrollToOffset');
    await renderHome();
    await screen.findByText('Dernier point à 14h');
    scrollToOffset.mockClear();

    await fireEvent.press(screen.getByTestId('sort-segment-2'));
    // The pager's pageSelected echo arrives over the bridge, a task
    // after the jump — the reset rides it (one path for taps/swipes).
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(scrollToOffset).toHaveBeenCalledWith({
      offset: -(59 + 50 + 12),
      animated: false,
    });
  });

  it('a tap drives the pager to that sort page (#197)', async () => {
    await renderHome();
    await screen.findByText('Dernier point à 14h');
    mockPagerMethods.setPageWithoutAnimation.mockClear();

    await fireEvent.press(screen.getByTestId('sort-segment-2'));

    expect(mockPagerMethods.setPageWithoutAnimation).toHaveBeenCalledWith(2);
  });

  it('a landing swipe swaps the rows and pairs the control (#197)', async () => {
    await renderHome();
    await screen.findByText('Dernier point à 14h');

    // The native event a swipe emits when page 2 becomes selected —
    // the mock lands the pager there and notifies the app.
    await act(async () => {
      mockPagerMethods.emitPageSelected?.({ nativeEvent: { position: 2 } });
    });

    expect(rowOrder()).toEqual(['cyclone', 'budget']);
    expect(
      screen.getByTestId('sort-segment-2').props.accessibilityState,
    ).toEqual({ selected: true });
    expect(
      screen.getByTestId('sort-segment-1').props.accessibilityState,
    ).toEqual({ selected: false });
  });

  describe('Android: the sorts are tabs in the header', () => {
    let os: jest.ReplaceProperty<typeof Platform.OS>;
    beforeEach(() => {
      os = jest.replaceProperty(Platform, 'OS', 'android');
    });
    afterEach(() => os.restore());

    it('no floating switcher — the tabs carry Brûlant at launch', async () => {
      await renderHome();
      await screen.findByText('Dernier point à 14h');

      expect(screen.queryByTestId('sort-switcher')).toBeNull();
      expect(screen.queryByTestId('sort-segment-1')).toBeNull();
      expect(screen.getByTestId('sort-tab-1').props.accessibilityState).toEqual(
        { selected: true },
      );
    });

    it('a tab tap animates the pager to that sort', async () => {
      await renderHome();
      await screen.findByText('Dernier point à 14h');
      mockPagerMethods.setPage.mockClear();
      mockPagerMethods.setPageWithoutAnimation.mockClear();

      await fireEvent.press(screen.getByTestId('sort-tab-2'));
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(mockPagerMethods.setPage).toHaveBeenCalledWith(2);
      expect(mockPagerMethods.setPageWithoutAnimation).not.toHaveBeenCalled();
      expect(rowOrder()).toEqual(['cyclone', 'budget']);
      expect(screen.getByTestId('sort-tab-2').props.accessibilityState).toEqual(
        { selected: true },
      );
    });

    it('a landing swipe selects its tab', async () => {
      await renderHome();
      await screen.findByText('Dernier point à 14h');

      await act(async () => {
        mockPagerMethods.emitPageSelected?.({ nativeEvent: { position: 0 } });
      });

      expect(screen.getByTestId('sort-tab-0').props.accessibilityState).toEqual(
        { selected: true },
      );
      expect(screen.getByTestId('sort-tab-1').props.accessibilityState).toEqual(
        { selected: false },
      );
    });
  });

  it('the landed page resets only once the pager settles idle (#197)', async () => {
    const scrollToOffset = jest.spyOn(FlatList.prototype, 'scrollToOffset');
    await renderHome();
    await screen.findByText('Dernier point à 14h');
    scrollToOffset.mockClear();

    // The spike's event order: the finger lifts (dragging → settling),
    // the page lands, then the pager goes idle.
    await act(async () => {
      mockPagerMethods.emitStateChanged?.({
        nativeEvent: { pageScrollState: 'dragging' },
      });
      mockPagerMethods.emitStateChanged?.({
        nativeEvent: { pageScrollState: 'settling' },
      });
      mockPagerMethods.emitPageSelected?.({ nativeEvent: { position: 2 } });
    });
    // Mid-settle: no yank.
    expect(scrollToOffset).not.toHaveBeenCalled();

    await act(async () => {
      mockPagerMethods.emitStateChanged?.({
        nativeEvent: { pageScrollState: 'idle' },
      });
    });

    expect(scrollToOffset).toHaveBeenCalledWith({
      offset: -(59 + 50 + 12),
      animated: false,
    });
  });

  describe('the burger tile (#198)', () => {
    // The tile tests share the prelude: the home rendered and settled,
    // then the burger opens the tile (the flush — the burger's setState
    // lands with the act, the drawer re-renders open).
    async function openTile() {
      await renderHome();
      await screen.findByText('Dernier point à 14h');
      await act(async () => {
        fireEvent.press(screen.getByTestId('burger-button'));
      });
    }

    // Each test spies BackHandler to watch the back seam — restore, or
    // the next test's spy inherits the previous one's recorded calls.
    afterEach(() => {
      jest.restoreAllMocks();
      mockDrawerMethods.props = null;
    });

    it('the burger opens the tile with the pinned drawer shape', async () => {
      await openTile();

      expect(screen.getByTestId('drawer-tile')).toBeTruthy();
      expect(mockDrawerMethods.props).toMatchObject({
        open: true,
        drawerPosition: 'right',
        drawerType: 'back',
        // The canvas over the library's white container — no light
        // seam at the drawer's edge.
        drawerStyle: { width: '78%', backgroundColor: '#fcfcfc' },
        // The scrim stays tappable but invisible — in this back-type
        // drawer a dim renders OVER the page card. The separation is
        // the page's wash plus the cast shadow over the shared canvas.
        overlayStyle: { backgroundColor: 'transparent' },
      });
      // The wordmark and the two static-route rows ride in the tile.
      expect(screen.getByLabelText('Prisme')).toBeTruthy();
      expect(
        screen.getByRole('button', {
          name: 'Classement des médias',
        }),
      ).toBeTruthy();
      expect(
        screen.getByRole('button', { name: 'Comment fonctionne Prisme' }),
      ).toBeTruthy();
    });

    it("Android: Material's modal drawer — over the page, a scrim, a rounded open edge", async () => {
      const os = jest.replaceProperty(Platform, 'OS', 'android');
      try {
        await openTile();

        expect(mockDrawerMethods.props).toMatchObject({
          open: true,
          drawerPosition: 'right',
          drawerType: 'front',
          // The raised surface, rounded where it meets the page.
          drawerStyle: {
            width: '78%',
            backgroundColor: '#ffffff',
            borderTopLeftRadius: 28,
            borderBottomLeftRadius: 28,
          },
          // Material's scrim: the page stays put, dimmed beneath.
          overlayStyle: { backgroundColor: 'rgba(0, 0, 0, 0.32)' },
        });
      } finally {
        os.restore();
      }
    });

    it('a tile row pushes its route and closes the tile', async () => {
      await openTile();

      await act(async () => {
        fireEvent.press(
          screen.getByRole('button', { name: 'Comment fonctionne Prisme' }),
        );
      });

      expect(mockPush).toHaveBeenCalledWith('/methode');
      expect(screen.queryByTestId('drawer-tile')).toBeNull();
    });

    it('home state survives open and close', async () => {
      const addEventListener = jest.spyOn(BackHandler, 'addEventListener');
      await renderHome();
      await screen.findByText('Dernier point à 14h');

      // Switch to Nouveau, then round-trip the tile over it (close via
      // the Android back seam — the path the drawer itself wires).
      await fireEvent.press(screen.getByTestId('sort-segment-2'));
      // The pager's pageSelected echo lands the sort over the bridge —
      // a task after the jump; flush it before the drawer round-trip.
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      await act(async () => {
        fireEvent.press(screen.getByTestId('burger-button'));
      });
      const handler = addEventListener.mock.calls.at(-1)?.[1];
      await act(async () => {
        handler?.({ type: 'hardwareBackPress', timeStamp: 0 });
      });
      expect(screen.queryByTestId('drawer-tile')).toBeNull();

      // The landed sort is untouched by the drawer round-trip.
      expect(
        screen.getByTestId('sort-segment-2').props.accessibilityState,
      ).toEqual({ selected: true });
      expect(rowOrder()).toEqual(['cyclone', 'budget']);
    });

    it('iOS opens the tile with the edge swipe too', async () => {
      await renderHome();
      await screen.findByText('Dernier point à 14h');

      expect(mockDrawerMethods.props?.swipeEnabled).toBe(true);
    });

    it('Android leaves the edge swipe to system back — the burger opens the tile', async () => {
      const os = jest.replaceProperty(Platform, 'OS', 'android');
      try {
        await renderHome();
        await screen.findByText('Dernier point à 14h');

        // Closed: no swipe claimed, the edge is Android's back gesture.
        expect(mockDrawerMethods.props?.swipeEnabled).toBe(false);

        // Open: the pan swipes the tile closed.
        await act(async () => {
          fireEvent.press(screen.getByTestId('burger-button'));
        });
        expect(mockDrawerMethods.props).toMatchObject({
          open: true,
          swipeEnabled: true,
        });
      } finally {
        os.restore();
      }
    });

    it('Android back closes the tile, and only the open tile owns the back press', async () => {
      const addEventListener = jest.spyOn(BackHandler, 'addEventListener');
      await openTile();

      // Exactly one hardwareBackPress subscription exists — the open
      // tile's. The closed home beneath claims none.
      const calls = addEventListener.mock.calls.filter(
        ([event]) => event === 'hardwareBackPress',
      );
      expect(calls).toHaveLength(1);
      const [event, handler] = calls[0];

      let handled: boolean | undefined;
      await act(async () => {
        handled = handler({ type: 'hardwareBackPress', timeStamp: 0 });
      });
      // True: the tile consumes the press, no route pops beneath it.
      expect(handled).toBe(true);
      expect(screen.queryByTestId('drawer-tile')).toBeNull();
    });
  });

  describe('the list batches (#211)', () => {
    // A Nouveau long enough to batch: 60 Stories, each with a
    // hotlinked image, served by a client that never touches the disk or
    // the network.
    const base = fixtureEdition.stories[1] as Story;
    const many: Story[] = Array.from({ length: 60 }, (_, index) => ({
      ...base,
      id: `story-${index}`,
      slug: `story-${index}`,
      title: `Sujet numéro ${index}`,
      articles: base.articles.map((article) => ({
        ...article,
        imageUrl: `https://img.example/${index}.jpg`,
      })),
    }));
    const snapshot: EditionSnapshot = {
      edition: {
        ...(fixtureEdition as Edition),
        latestStories: many,
      },
      outlets: fixtureOutlets as Outlet[],
      builtAt: fixtureEdition.builtAt,
    };
    const client: EditionClient = {
      readCache: async () => snapshot,
      revalidate: async () => ({ kind: 'unchanged', snapshot }),
      readStoryCache: async () => null,
      resolveStory: async () => ({ kind: 'unavailable', error: null }),
    };

    const nouveau = () => screen.getByTestId('stories-nouveau');

    // Render, then land on Nouveau — the pager shows one page at a time.
    async function openNouveau() {
      await renderHome(client);
      await screen.findByText('Dernier point à 14h');
      await fireEvent.press(screen.getByTestId('sort-segment-2'));
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    }
    it('shows 25 Stories, then 25 more per near-end threshold, up to the end', async () => {
      await openNouveau();
      const reachEnd = () =>
        act(async () => {
          fireEvent(nouveau(), 'endReached', { distanceFromEnd: 0 });
        });

      expect(nouveau().props.data).toHaveLength(25);
      await reachEnd();
      expect(nouveau().props.data).toHaveLength(50);
      await reachEnd();
      expect(nouveau().props.data).toHaveLength(60);
      // Exhausted: a further threshold adds nothing.
      await reachEnd();
      expect(nouveau().props.data).toHaveLength(60);
    });

    it('closes the exhausted list with no count line', async () => {
      await openNouveau();
      for (let batch = 0; batch < 2; batch++) {
        await act(async () => {
          fireEvent(nouveau(), 'endReached', { distanceFromEnd: 0 });
        });
      }

      expect(screen.queryByText(/sujets — dernier point à/)).toBeNull();
    });
  });

  describe('the hero (#212)', () => {
    // The budget Story with a hotlinked image; the cyclone has none.
    const budget = fixtureEdition.stories[0] as Story;
    const cyclone = fixtureEdition.stories[1] as Story;
    const illustrated: Story = {
      ...budget,
      articles: budget.articles.map((article) => ({
        ...article,
        imageUrl: 'https://img.example/budget.jpg',
      })),
    };
    const snapshot: EditionSnapshot = {
      edition: {
        ...(fixtureEdition as Edition),
        // Top and Brûlant lead with the illustrated budget; Nouveau
        // leads with the cyclone, which has no image.
        stories: [illustrated, cyclone],
        feedStories: [illustrated, cyclone],
        latestStories: [cyclone, illustrated],
      },
      outlets: fixtureOutlets as Outlet[],
      builtAt: fixtureEdition.builtAt,
    };
    const client: EditionClient = {
      readCache: async () => snapshot,
      revalidate: async () => ({ kind: 'unchanged', snapshot }),
      readStoryCache: async () => null,
      resolveStory: async () => ({ kind: 'unavailable', error: null }),
    };

    it('renders the first Story as the hero when it has an image, the rest as cards', async () => {
      await renderHome(client);
      await screen.findByText('Dernier point à 14h');

      expect(screen.getAllByTestId('hero-badge-slot')).toHaveLength(1);
      // The cyclone stays a card: one thumbnail, the hero has none.
      expect(screen.getAllByTestId('story-thumbnail')).toHaveLength(1);
    });

    it('captions the hero photo with its visible Photo credit line, no ⓘ (#242)', async () => {
      await renderHome(client);
      await screen.findByText('Dernier point à 14h');

      const captions = screen.getAllByTestId('photo-caption');
      expect(captions).toHaveLength(1);
      expect(captions[0]).toHaveTextContent(/\S/);
      expect(screen.queryByTestId('image-credit')).toBeNull();
      expect(
        screen.getByRole('button', { name: /Crédit photo : \S[^.]*\.$/ }),
      ).toBeTruthy();
    });

    it('sends the site origin as Referer with every image, the feed URL untouched (#240)', async () => {
      await renderHome(client);
      await screen.findByText('Dernier point à 14h');

      const images = screen.getAllByTestId('story-image');
      expect(images.length).toBeGreaterThanOrEqual(1);
      for (const image of images) {
        expect(image.props.source[0]).toEqual({
          uri: 'https://img.example/budget.jpg',
          headers: { Referer: 'https://leprisme.info/' },
        });
      }
    });

    it('clears the header above the hero like any list', async () => {
      await renderHome(client);
      await screen.findByText('Dernier point à 14h');

      expect(screen.getByTestId('stories-brulant').props.contentInset.top).toBe(
        59 + 50 + 12,
      );
    });

    it('shows no hero in a sort whose first Story has no image', async () => {
      await renderHome(client);
      await screen.findByText('Dernier point à 14h');

      await fireEvent.press(screen.getByTestId('sort-segment-2'));

      expect(screen.queryByTestId('hero-badge-slot')).toBeNull();
      expect(screen.getByTestId('stories-nouveau').props.contentInset.top).toBe(
        59 + 50 + 12,
      );
    });

    it("shows no hero when the first Story's image comes from an Outlet not in the config", async () => {
      const excluded: Story = {
        ...illustrated,
        articles: illustrated.articles.map((article) => ({
          ...article,
          outletId: 'excluded',
        })),
      };
      const unknown: EditionSnapshot = {
        ...snapshot,
        edition: {
          ...snapshot.edition,
          stories: [excluded, cyclone],
          feedStories: [excluded, cyclone],
          latestStories: [cyclone, excluded],
        },
      };
      await renderHome({
        ...client,
        readCache: async () => unknown,
        revalidate: async () => ({ kind: 'unchanged', snapshot: unknown }),
      });
      await screen.findByText('Dernier point à 14h');

      // Both Stories stay cards, their thumbnails the placeholder.
      expect(screen.queryByTestId('hero-badge-slot')).toBeNull();
      expect(screen.getAllByTestId('story-thumbnail')).toHaveLength(2);
      expect(screen.queryAllByTestId('story-image')).toHaveLength(0);
    });

    it("shows no hero when the first Story's images are hidden or withdrawn, never requesting them (#244)", async () => {
      // The published image policies: L'Obs and Le Monde hide their
      // images, Le Figaro withdraws this one.
      const policies: Record<string, Outlet['imagePolicy']> = {
        lobs: { display: 'hidden', withdrawn: [] },
        'le-monde': { display: 'hidden', withdrawn: [] },
        'le-figaro': {
          display: 'shown',
          withdrawn: ['https://img.example/budget.jpg'],
        },
      };
      const refused: EditionSnapshot = {
        ...snapshot,
        outlets: snapshot.outlets.map((outlet) => ({
          ...outlet,
          imagePolicy: policies[outlet.id] ?? outlet.imagePolicy,
        })),
      };
      await renderHome({
        ...client,
        readCache: async () => refused,
        revalidate: async () => ({ kind: 'unchanged', snapshot: refused }),
      });
      await screen.findByText('Dernier point à 14h');

      // Both Stories stay cards, their thumbnails the placeholder.
      expect(screen.queryByTestId('hero-badge-slot')).toBeNull();
      expect(screen.getAllByTestId('story-thumbnail')).toHaveLength(2);
      expect(screen.queryAllByTestId('story-image')).toHaveLength(0);
      expect(
        screen.getAllByTestId('image-fallback', {
          includeHiddenElements: true,
        }),
      ).toHaveLength(2);
    });

    it('a tap on the hero pushes the story route', async () => {
      mockPush.mockClear();
      await renderHome(client);
      await screen.findByText('Dernier point à 14h');

      fireEvent.press(
        screen.getAllByRole('button', { name: /^Le budget 2027/ })[0],
      );

      expect(mockPush).toHaveBeenCalledWith(
        '/2026-11-10/budget-2027-en-commission/',
      );
    });
  });
});

describe('« Faits nouveaux » badges (issue #210, ADR-0045)', () => {
  const budget = fixtureEdition.stories[0] as Story;
  const cyclone = fixtureEdition.stories[1] as Story;
  const summarizedAt = Date.parse(budget.summarizedAt as string);
  const illustrated: Story = {
    ...budget,
    articles: budget.articles.map((article) => ({
      ...article,
      imageUrl: 'https://img.example/budget.jpg',
    })),
  };

  function baselineOf(
    stories: Record<string, number | null>,
    gate?: Promise<void>,
  ): ReadBaselineStorage {
    const blob = JSON.stringify({
      version: 4,
      stories: Object.fromEntries(
        Object.entries(stories).map(([id, readSummarizedAt]) => [
          id,
          { readSummarizedAt, readAt: Date.now() },
        ]),
      ),
    });
    return {
      getItem: async (key) => {
        await gate;
        return key === READ_BASELINE_KEY ? blob : null;
      },
      setItem: async () => undefined,
    };
  }

  function clientOver(snapshots: EditionSnapshot[]): EditionClient {
    const [first, ...later] = snapshots;
    return {
      readCache: async () => first,
      revalidate: jest
        .fn()
        .mockResolvedValueOnce({ kind: 'unchanged', snapshot: first })
        .mockImplementation(async () => ({
          kind: later.length > 0 ? 'fresh' : 'unchanged',
          snapshot: later.shift() ?? first,
        })),
      readStoryCache: async () => null,
      resolveStory: async () => ({ kind: 'unavailable', error: null }),
    } as unknown as EditionClient;
  }

  const snapshotOf = (stories: Story[]): EditionSnapshot => ({
    edition: {
      ...(fixtureEdition as Edition),
      stories,
      feedStories: stories,
      latestStories: stories,
    },
    outlets: fixtureOutlets as Outlet[],
    builtAt: fixtureEdition.builtAt,
  });

  const READ_OLD = summarizedAt - 60_000;

  it('badges a Story that was opened and rewritten since, in every sort', async () => {
    const client = clientOver([snapshotOf([cyclone, budget])]);
    await renderHome(client, baselineOf({ [budget.id]: READ_OLD }));
    await screen.findByText('Dernier point à 14h');

    // The pager shows one page at a time: walk Brûlant, Top, Tout.
    for (const segment of [null, 'sort-segment-0', 'sort-segment-2']) {
      if (segment != null) await fireEvent.press(screen.getByTestId(segment));
      await waitFor(() =>
        expect(
          screen.getByRole('button', {
            name: /^Faits nouveaux, Le budget 2027/,
          }),
        ).toBeTruthy(),
      );
      expect(screen.getAllByText('Faits nouveaux')).toHaveLength(1);
    }
  });

  it('badges the hero too, in its slot', async () => {
    const client = clientOver([snapshotOf([illustrated, cyclone])]);
    await renderHome(client, baselineOf({ [budget.id]: READ_OLD }));
    await screen.findByText('Dernier point à 14h');

    await waitFor(() =>
      expect(
        within(screen.getAllByTestId('hero-badge-slot')[0]).getByText(
          'Faits nouveaux',
        ),
      ).toBeTruthy(),
    );
  });

  it('never badges a Story that is only listed', async () => {
    const client = clientOver([snapshotOf([cyclone, budget])]);
    await renderHome(client, baselineOf({}));
    await screen.findByText('Dernier point à 14h');
    await act(async () => undefined);

    expect(screen.queryByText('Faits nouveaux')).toBeNull();
  });

  it('shows no badge before the baseline has loaded', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const client = clientOver([snapshotOf([cyclone, budget])]);
    await renderHome(client, baselineOf({ [budget.id]: READ_OLD }, gate));
    await screen.findByText('Dernier point à 14h');

    expect(screen.queryByText('Faits nouveaux')).toBeNull();

    await act(async () => release());
    await waitFor(() =>
      expect(screen.getAllByText('Faits nouveaux').length).toBeGreaterThan(0),
    );
  });

  it('drops the badge at once when the Story is read again', async () => {
    let record!: (id: string, at: number | null) => void;
    function Probe() {
      record = useReadBaseline().recordRead;
      return null;
    }
    const client = clientOver([snapshotOf([cyclone, budget])]);
    const baseline = baselineOf({ [budget.id]: READ_OLD });
    await render(
      <ModeProvider>
        <ReadBaselineProvider storage={baseline}>
          <SafeAreaProvider
            initialMetrics={{
              insets: { top: 59, bottom: 34, left: 0, right: 0 },
              frame: { x: 0, y: 0, width: 393, height: 852 },
            }}
          >
            <EditionProvider client={client}>
              <Probe />
              <Home />
            </EditionProvider>
          </SafeAreaProvider>
        </ReadBaselineProvider>
      </ModeProvider>,
    );
    await waitFor(() =>
      expect(screen.getAllByText('Faits nouveaux').length).toBeGreaterThan(0),
    );

    await act(async () => record(budget.id, summarizedAt));

    expect(screen.queryByText('Faits nouveaux')).toBeNull();
  });

  it('adds the badge when a fresher Edition brings a newer rewrite, without leaving', async () => {
    const rewritten: Story = {
      ...budget,
      summarizedAt: new Date(summarizedAt + 3_600_000).toISOString(),
    };
    const client = clientOver([
      snapshotOf([cyclone, budget]),
      snapshotOf([cyclone, rewritten]),
    ]);
    // Read at the cached version: nothing to flag yet.
    await renderHome(client, baselineOf({ [budget.id]: summarizedAt }));
    await screen.findByText('Dernier point à 14h');
    await act(async () => undefined);
    expect(screen.queryByText('Faits nouveaux')).toBeNull();

    await act(async () => {
      fireEvent(screen.getByTestId('stories-brulant'), 'refresh');
    });

    await waitFor(() =>
      expect(screen.getAllByText('Faits nouveaux').length).toBeGreaterThan(0),
    );
  });
});
