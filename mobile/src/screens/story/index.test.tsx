import {
  type Edition,
  type ImagePolicy,
  type Outlet,
  READ_BASELINE_KEY,
  type Story as StoryModel,
  storyAddress,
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
import * as WebBrowser from 'expo-web-browser';
import {
  AppState,
  type AppStateStatus,
  Linking,
  Share,
  StyleSheet,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import fixtureEdition from '@/data/__fixtures__/edition.json';
import fixtureOutlets from '@/data/__fixtures__/outlets.json';
import { EditionProvider } from '@/data/edition';
import type {
  EditionClient,
  EditionSnapshot,
  StoryResolution,
} from '@/data/edition-client';
import { editionCacheDirectory } from '@/data/runtime';
import { ModeProvider, type ModeStorage } from '@/mode/mode';
import { collectMarkers, type MarkerNode } from '@/test/tree';
import {
  ReadBaselineProvider,
  type ReadBaselineStorage,
} from '@/trending/read-baseline';
import { Story } from './index';

// The offline proof (issue #179): the disk cache seeded with the fixture,
// the network down — the screen still reads the Edition.
const realFetch = globalThis.fetch;

// The chrome pops via the router (issue #195's push; 5e's back).
const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack }),
}));

// The mode pill pulls the native sheet and haptics (issue #196).
jest.mock('@lodev09/react-native-true-sheet', () => ({
  TrueSheet: require('@/chrome/true-sheet.mock').MockTrueSheet,
}));

// The hero caption opens the photo's Article in the in-app browser.
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(async () => ({ type: 'cancel' })),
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

const DAY = '2026-11-10';
const SLUG = 'budget-2027-en-commission';

// The route's day and slug become props at the route (issue #204's seam).
function storyTree(
  day: string,
  slug: string,
  client?: EditionClient,
  baselineStorage?: ReadBaselineStorage,
  modeStorage?: ModeStorage,
) {
  return (
    <ModeProvider {...(modeStorage != null && { storage: modeStorage })}>
      <ReadBaselineProvider
        {...(baselineStorage != null && { storage: baselineStorage })}
      >
        <SafeAreaProvider
          initialMetrics={{
            insets: { top: 59, bottom: 34, left: 0, right: 0 },
            frame: { x: 0, y: 0, width: 393, height: 852 },
          }}
        >
          <EditionProvider {...(client != null && { client })}>
            <Story
              key={storyAddress({ storyDay: day, slug }).key}
              day={day}
              slug={slug}
            />
          </EditionProvider>
        </SafeAreaProvider>
      </ReadBaselineProvider>
    </ModeProvider>
  );
}

describe('the story screen (issues #199, #204)', () => {
  test('the share pill offers the story’s public page, built from the snapshot', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    try {
      const view = await render(storyTree(DAY, SLUG));

      // The pill starts disabled; the cached Edition enables it.
      const pill = await waitFor(() => {
        const found = view.getByTestId('share-button');
        expect(found.props.accessibilityState?.disabled).toBe(false);
        return found;
      });

      // The mode rides the same surface (the grilling decision).
      expect(screen.getByTestId('mode-button')).toBeTruthy();

      await fireEvent.press(pill);
      // The literal target — the spec's shape over the fixture facts.
      expect(share).toHaveBeenCalledWith({
        url: 'https://leprisme.info/2026-11-10/budget-2027-en-commission/',
      });
    } finally {
      share.mockRestore();
    }
  });

  test('the back pill pops the route', async () => {
    await render(storyTree(DAY, SLUG));

    await fireEvent.press(screen.getByTestId('back-button'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('the share pill offers the web path from the first frame — even before the Edition lands', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    try {
      await render(storyTree(DAY, SLUG));

      await fireEvent.press(screen.getByTestId('share-button'));
      expect(share).toHaveBeenCalledWith({
        url: 'https://leprisme.info/2026-11-10/budget-2027-en-commission/',
      });
    } finally {
      share.mockRestore();
    }
  });

  test('a path the Edition does not carry, offline with nothing cached, shows the offline state', async () => {
    // The default fetch is down: the Story is looked up and unreachable.
    await render(storyTree(DAY, 'sujet-disparu'));

    await waitFor(() =>
      expect(screen.getByTestId('story-unavailable')).toBeTruthy(),
    );
    expect(
      screen.getByText(
        'Impossible de charger ce sujet. Vérifiez votre connexion et réessayez.',
      ),
    ).toBeTruthy();
    expect(screen.queryByTestId('story-body')).toBeNull();
  });

  test('« Lire sur leprisme.info » opens the web page — and the share pill still works', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    try {
      await render(storyTree(DAY, 'sujet-disparu'));
      await waitFor(() => screen.getByTestId('story-unavailable'));

      await fireEvent.press(
        screen.getByRole('button', { name: 'Lire sur leprisme.info' }),
      );
      expect(open).toHaveBeenCalledWith(
        'https://leprisme.info/2026-11-10/sujet-disparu/',
      );

      await fireEvent.press(screen.getByTestId('share-button'));
      expect(share).toHaveBeenCalledWith({
        url: 'https://leprisme.info/2026-11-10/sujet-disparu/',
      });
    } finally {
      open.mockRestore();
      share.mockRestore();
    }
  });

  test('a failed cold open still offers the way out — never a dead end', async () => {
    const client = {
      readCache: jest.fn().mockResolvedValue(null),
      revalidate: jest
        .fn()
        .mockResolvedValue({ kind: 'unavailable', error: new Error('off') }),
      readStoryCache: jest.fn(),
      resolveStory: jest.fn(),
    } as unknown as EditionClient;

    await render(storyTree(DAY, SLUG, client));

    // No Edition at all: nothing to resolve against, nothing requested.
    await waitFor(() => screen.getByTestId('story-unavailable'));
    expect(client.resolveStory).not.toHaveBeenCalled();
  });

  test('no not-found flash while the Edition is still loading', async () => {
    const client = {
      readCache: jest.fn().mockResolvedValue(null),
      revalidate: jest.fn(() => new Promise(() => undefined)),
    } as unknown as EditionClient;

    await render(storyTree(DAY, SLUG, client));

    expect(screen.queryByTestId('story-gone')).toBeNull();
    expect(screen.queryByTestId('story-unavailable')).toBeNull();
  });

  test('the story stays pinned when a refresh drops it from the Edition', async () => {
    const cached: EditionSnapshot = {
      edition: fixtureEdition as unknown as Edition,
      outlets: fixtureOutlets as unknown as Outlet[],
      builtAt: fixtureEdition.builtAt,
    };
    const emptied: EditionSnapshot = {
      ...cached,
      edition: {
        ...cached.edition,
        stories: [],
        feedStories: [],
        latestStories: [],
      },
    };
    const client = {
      readCache: jest.fn().mockResolvedValue(cached),
      revalidate: jest
        .fn()
        .mockResolvedValueOnce({ kind: 'unchanged', snapshot: cached })
        .mockResolvedValue({ kind: 'fresh', snapshot: emptied }),
    } as unknown as EditionClient;

    // Capture the foreground listener — the refresh arrives through it.
    let wake: ((state: AppStateStatus) => void) | undefined;
    const original = AppState.addEventListener;
    AppState.addEventListener = ((_type: string, listener: typeof wake) => {
      wake = listener;
      return { remove: jest.fn() };
    }) as typeof AppState.addEventListener;
    try {
      await render(storyTree(DAY, SLUG, client));
      await waitFor(() => screen.getByTestId('story-body'));

      await act(async () => {
        wake?.('active');
      });
      await waitFor(() => expect(client.revalidate).toHaveBeenCalledTimes(2));

      // The Edition no longer carries the Story; the page is unchanged.
      expect(screen.getByTestId('story-body')).toBeTruthy();
      expect(screen.getAllByText(/budget 2027/i).length).toBeGreaterThan(0);
      expect(screen.queryByTestId('story-gone')).toBeNull();
    } finally {
      AppState.addEventListener = original;
    }
  });

  test('the chrome renders above the content — the pills win hit-testing', async () => {
    const { toJSON } = await render(storyTree(DAY, SLUG));
    await waitFor(() => screen.getByTestId('story-body'));

    // RN presses land on the topmost later sibling: the header must
    // render AFTER the screen's body, or the pills go dead (the
    // simulator-found bug on the static pages, issue #199).
    const markers = collectMarkers(toJSON() as MarkerNode);
    expect(markers.indexOf('back-button')).toBeGreaterThan(
      markers.indexOf('story-body'),
    );
  });
});

// --- Any published Story, not only the Edition's (issue #208) -----------

const OFF_DAY = '2026-11-09';
const OFF_SLUG = 'vieux-sujet';

function offStory(title: string): StoryModel {
  return {
    id: 'vieux',
    slug: OFF_SLUG,
    title,
    createdAt: '2026-11-09T05:00:00.000Z',
    storyDay: OFF_DAY,
    articles: [],
  };
}

const cachedSnapshot: EditionSnapshot = {
  edition: fixtureEdition as unknown as Edition,
  outlets: fixtureOutlets as unknown as Outlet[],
  builtAt: fixtureEdition.builtAt,
};

/** A client over the fixture Edition with the per-Story door injected. */
function storyClient(story: {
  cached?: StoryModel | null;
  resolve: () => Promise<StoryResolution>;
}) {
  return {
    readCache: jest.fn().mockResolvedValue(cachedSnapshot),
    revalidate: jest
      .fn()
      .mockResolvedValue({ kind: 'unchanged', snapshot: cachedSnapshot }),
    readStoryCache: jest.fn().mockResolvedValue(story.cached ?? null),
    resolveStory: jest.fn(story.resolve),
  } as unknown as EditionClient & {
    revalidate: jest.Mock;
    readStoryCache: jest.Mock;
    resolveStory: jest.Mock;
  };
}

describe('opening a Story the Edition does not carry (issue #208)', () => {
  test('renders the Story fetched by its path', async () => {
    const client = storyClient({
      resolve: async () => ({
        kind: 'found',
        story: offStory('Le vieux sujet'),
      }),
    });

    await render(storyTree(OFF_DAY, OFF_SLUG, client));

    await waitFor(() => screen.getByText('Le vieux sujet'));
    expect(screen.getByTestId('story-body')).toBeTruthy();
    expect(client.resolveStory).toHaveBeenCalledWith(
      OFF_DAY,
      OFF_SLUG,
      expect.objectContaining({ builtAt: fixtureEdition.builtAt }),
    );
  });

  test('shows the cached copy at once, then the refreshed one quietly', async () => {
    let land: (r: StoryResolution) => void = () => undefined;
    const client = storyClient({
      cached: offStory('Titre en cache'),
      resolve: () =>
        new Promise<StoryResolution>((resolve) => {
          land = resolve;
        }),
    });

    await render(storyTree(OFF_DAY, OFF_SLUG, client));

    await waitFor(() => screen.getByText('Titre en cache'));
    await act(async () => {
      land({ kind: 'found', story: offStory('Titre rafraîchi') });
    });
    await waitFor(() => screen.getByText('Titre rafraîchi'));
    expect(screen.queryByText('Titre en cache')).toBeNull();
  });

  test('says nothing of not-found while the Story is still being fetched', async () => {
    const client = storyClient({ resolve: () => new Promise(() => undefined) });

    await render(storyTree(OFF_DAY, OFF_SLUG, client));
    await waitFor(() => expect(client.resolveStory).toHaveBeenCalled());

    expect(screen.queryByTestId('story-gone')).toBeNull();
    expect(screen.queryByTestId('story-unavailable')).toBeNull();
  });

  test('a Story the site no longer publishes says so — with the web way out and the share pill', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    try {
      const client = storyClient({ resolve: async () => ({ kind: 'gone' }) });

      await render(storyTree(OFF_DAY, OFF_SLUG, client));

      await waitFor(() => screen.getByTestId('story-gone'));
      expect(
        screen.getByText('Ce sujet n’est plus publié sur leprisme.info.'),
      ).toBeTruthy();
      expect(screen.queryByTestId('story-body')).toBeNull();

      await fireEvent.press(
        screen.getByRole('button', { name: 'Lire sur leprisme.info' }),
      );
      expect(open).toHaveBeenCalledWith(
        'https://leprisme.info/2026-11-09/vieux-sujet/',
      );
      await fireEvent.press(screen.getByTestId('share-button'));
      expect(share).toHaveBeenCalledWith({
        url: 'https://leprisme.info/2026-11-09/vieux-sujet/',
      });
    } finally {
      open.mockRestore();
      share.mockRestore();
    }
  });

  test('a cached Story the site then 404s gives way to the gone state', async () => {
    const client = storyClient({
      cached: offStory('Titre en cache'),
      resolve: async () => ({ kind: 'gone' }),
    });

    await render(storyTree(OFF_DAY, OFF_SLUG, client));

    await waitFor(() => screen.getByTestId('story-gone'));
    expect(screen.queryByText('Titre en cache')).toBeNull();
  });

  test('an unreachable site with nothing cached shows the offline state, with the web way out and the share pill', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    try {
      const client = storyClient({
        resolve: async () => ({ kind: 'unavailable', error: new Error('off') }),
      });

      await render(storyTree(OFF_DAY, OFF_SLUG, client));

      await waitFor(() => screen.getByTestId('story-unavailable'));
      expect(screen.queryByTestId('story-gone')).toBeNull();

      await fireEvent.press(
        screen.getByRole('button', { name: 'Lire sur leprisme.info' }),
      );
      expect(open).toHaveBeenCalledWith(
        'https://leprisme.info/2026-11-09/vieux-sujet/',
      );
      await fireEvent.press(screen.getByTestId('share-button'));
      expect(share).toHaveBeenCalledTimes(1);
    } finally {
      open.mockRestore();
      share.mockRestore();
    }
  });

  test('stays pinned to the fetched Story when the Edition later carries the path', async () => {
    const client = storyClient({
      resolve: async () => ({
        kind: 'found',
        story: offStory('Copie du site'),
      }),
    });
    const carrying: EditionSnapshot = {
      ...cachedSnapshot,
      edition: {
        ...cachedSnapshot.edition,
        stories: [offStory('Copie de la une')],
      },
    };
    client.revalidate
      .mockResolvedValueOnce({ kind: 'unchanged', snapshot: cachedSnapshot })
      .mockResolvedValue({ kind: 'fresh', snapshot: carrying });

    let wake: ((state: AppStateStatus) => void) | undefined;
    const original = AppState.addEventListener;
    AppState.addEventListener = ((_type: string, listener: typeof wake) => {
      wake = listener;
      return { remove: jest.fn() };
    }) as typeof AppState.addEventListener;
    try {
      await render(storyTree(OFF_DAY, OFF_SLUG, client));
      await waitFor(() => screen.getByText('Copie du site'));

      await act(async () => {
        wake?.('active');
      });
      await waitFor(() => expect(client.revalidate).toHaveBeenCalledTimes(2));

      expect(screen.getByText('Copie du site')).toBeTruthy();
      expect(screen.queryByText('Copie de la une')).toBeNull();
    } finally {
      AppState.addEventListener = original;
    }
  });

  test('an Edition hit opens with no per-Story lookup at all', async () => {
    const client = storyClient({ resolve: async () => ({ kind: 'gone' }) });

    await render(storyTree(DAY, SLUG, client));

    await waitFor(() => screen.getAllByText(/budget 2027/i));
    expect(client.readStoryCache).not.toHaveBeenCalled();
    expect(client.resolveStory).not.toHaveBeenCalled();
  });
});

// --- « Faits nouveaux »: opening a Story records a read (issue #210) ------

function baselineStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => Promise.resolve(store.get(key) ?? null),
    setItem: (key: string, value: string) => {
      store.set(key, value);
      return Promise.resolve();
    },
    stories: (): Record<
      string,
      { readSummarizedAt: number | null; readAt: number }
    > => {
      const raw = store.get(READ_BASELINE_KEY);
      return raw == null ? {} : JSON.parse(raw).stories;
    },
  };
}

describe('opening a Story records a read (issue #210, ADR-0045)', () => {
  test('an Edition Story records its id and the summarizedAt it renders', async () => {
    const budget = fixtureEdition.stories[0];
    const storage = baselineStorage();

    await render(storyTree(DAY, SLUG, undefined, storage));

    await waitFor(() =>
      expect(storage.stories()[budget.id]?.readSummarizedAt).toBe(
        Date.parse(budget.summarizedAt as string),
      ),
    );
  });

  test('the cached copy counts offline; the fresh copy then raises it', async () => {
    const storage = baselineStorage();
    let finishFresh!: (resolution: StoryResolution) => void;
    const client = storyClient({
      cached: {
        ...offStory('Le vieux sujet'),
        summarizedAt: '2026-11-09T08:00:00.000Z',
      },
      resolve: () =>
        new Promise<StoryResolution>((resolve) => {
          finishFresh = resolve;
        }),
    });

    await render(storyTree(OFF_DAY, OFF_SLUG, client, storage));
    await waitFor(() =>
      expect(storage.stories().vieux?.readSummarizedAt).toBe(
        Date.parse('2026-11-09T08:00:00.000Z'),
      ),
    );

    await act(async () =>
      finishFresh({
        kind: 'found',
        story: {
          ...offStory('Le vieux sujet'),
          summarizedAt: '2026-11-09T11:00:00.000Z',
        },
      }),
    );
    await waitFor(() =>
      expect(storage.stories().vieux?.readSummarizedAt).toBe(
        Date.parse('2026-11-09T11:00:00.000Z'),
      ),
    );
  });

  test('a Story without summarizedAt is recorded as read with no version', async () => {
    const storage = baselineStorage();
    const client = storyClient({
      resolve: async () => ({
        kind: 'found',
        story: offStory('Le vieux sujet'),
      }),
    });

    await render(storyTree(OFF_DAY, OFF_SLUG, client, storage));

    await waitFor(() =>
      expect(storage.stories().vieux).toEqual({
        readSummarizedAt: null,
        readAt: expect.any(Number),
      }),
    );
  });

  test('a dead end records nothing', async () => {
    const storage = baselineStorage();

    await render(storyTree(DAY, 'sujet-disparu', undefined, storage));
    await waitFor(() => screen.getByTestId('story-unavailable'));

    expect(storage.stories()).toEqual({});
  });
});

// --- The header: hero, title, coverage, published line (issue #221) --------

// The budget Story over the fixture Outlets: L'Obs and Le Monde (gauche),
// Le Figaro (droite), no centre — so a centre Blindspot. 2 gauche / 1
// droite: 67 % in Couverture. In Exposition (Reach, sqrt-compressed:
// √10.5M + √95.5M against √125.9M) gauche leads at 54 %.
const budget = fixtureEdition.stories[0] as unknown as StoryModel;

/** A Story with a hotlinked image on Le Figaro's Article. */
const withImage: StoryModel = {
  ...budget,
  articles: budget.articles.map((article) =>
    article.outletId === 'le-figaro'
      ? { ...article, imageUrl: 'https://img.example/budget.jpg' }
      : article,
  ),
};

/** A client whose Edition carries exactly this Story (and one centre
 *  Outlet), its Outlets' image policies as published unless overridden. */
function clientWith(
  story: StoryModel,
  policies: Record<string, ImagePolicy> = {},
) {
  const outlets: Outlet[] = [
    ...cachedSnapshot.outlets,
    { ...cachedSnapshot.outlets[0], id: 'le-centre', leaning: 'centre' },
  ];
  const snapshot: EditionSnapshot = {
    ...cachedSnapshot,
    outlets: outlets.map((outlet) => ({
      ...outlet,
      imagePolicy: policies[outlet.id] ?? outlet.imagePolicy,
    })),
    edition: {
      ...cachedSnapshot.edition,
      stories: [story],
      feedStories: [],
      latestStories: [],
    },
  };
  return {
    readCache: jest.fn().mockResolvedValue(snapshot),
    revalidate: jest.fn().mockResolvedValue({ kind: 'unchanged', snapshot }),
  } as unknown as EditionClient;
}

async function renderHeader(
  story: StoryModel,
  modeStorage?: ModeStorage,
  policies?: Record<string, ImagePolicy>,
): Promise<void> {
  await render(
    storyTree(
      story.storyDay,
      story.slug,
      clientWith(story, policies),
      undefined,
      modeStorage,
    ),
  );
  await waitFor(() => screen.getByTestId('story-body'));
  // The stored mode lands a tick after mount.
  await act(async () => undefined);
}

const exposure: ModeStorage = {
  getItem: async () => 'exposure',
  setItem: async () => undefined,
};

// Fake only the clock: the published line compares against `new Date()`.
const fakeNow = (iso: string) =>
  jest.useFakeTimers({
    now: new Date(iso),
    doNotFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'setImmediate',
      'clearImmediate',
      'nextTick',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
    ],
  });

const fontSize = (element: { props: { style?: unknown } }) =>
  StyleSheet.flatten(element.props.style as never).fontSize;

describe('the story header (issue #221)', () => {
  afterEach(() => jest.useRealTimers());

  test('with an image: the full-bleed hero and its credit, then the section and the title', async () => {
    await renderHeader(withImage);

    const hero = screen.getByTestId('story-hero');
    // 16:9, full-bleed: no radius, no horizontal margin.
    const frame = StyleSheet.flatten(hero.props.style);
    expect(frame.aspectRatio).toBeCloseTo(16 / 9);
    expect(frame.borderRadius).toBeUndefined();

    expect(screen.getByText('Politique')).toBeTruthy();
    const title = screen.getByRole('header', { name: budget.title });
    expect(fontSize(title)).toBe(24);

    // The credit names the Outlet that supplied the photo, pinned on
    // its corner, and reads as a link.
    expect(
      screen.getByRole('link', { name: 'Crédit photo : Le Figaro' }),
    ).toHaveTextContent('Le Figaro');
    expect(within(hero).getByTestId('photo-caption')).toBeTruthy();

    // Hero first, then the section, then the title.
    const markers = collectMarkers(screen.toJSON() as MarkerNode);
    expect(markers.indexOf('story-hero')).toBeLessThan(
      markers.indexOf('Politique'),
    );
    expect(markers.indexOf('Politique')).toBeLessThan(
      markers.indexOf(budget.title),
    );
  });

  test('the hero photo carries the site origin as Referer, the feed URL untouched (#240)', async () => {
    await renderHeader(withImage);

    expect(
      within(screen.getByTestId('story-hero')).getByTestId('story-image').props
        .source[0],
    ).toEqual({
      uri: 'https://img.example/budget.jpg',
      headers: { Referer: 'https://leprisme.info/' },
    });
  });

  test('a press on the caption opens the photo’s Article in the in-app browser (#242)', async () => {
    (WebBrowser.openBrowserAsync as jest.Mock).mockClear();
    await renderHeader(withImage);

    await fireEvent.press(
      screen.getByRole('link', { name: 'Crédit photo : Le Figaro' }),
    );

    const figaro = withImage.articles.find((a) => a.outletId === 'le-figaro')!;
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      figaro.url,
      expect.objectContaining({ toolbarColor: expect.any(String) }),
    );
  });

  test('no ⓘ: the credit stays visible as the page scrolls', async () => {
    await renderHeader(withImage);

    expect(screen.queryByTestId('image-credit')).toBeNull();
    await fireEvent(screen.getByTestId('story-body'), 'scrollBeginDrag');
    expect(screen.getByTestId('photo-caption')).toHaveTextContent('Le Figaro');
  });

  test('without an image: no hero, the page starts at the title, 28 pt', async () => {
    await renderHeader(budget);

    expect(screen.queryByTestId('story-hero')).toBeNull();
    expect(screen.queryByTestId('photo-caption')).toBeNull();
    const title = screen.getByRole('header', { name: budget.title });
    expect(fontSize(title)).toBe(28);
  });

  test('an image from an Outlet not in the config: no hero, never requested', async () => {
    // Le Figaro's Article, its Outlet since excluded from the config.
    await renderHeader({
      ...withImage,
      articles: withImage.articles.map((article) =>
        article.outletId === 'le-figaro'
          ? { ...article, outletId: 'excluded' }
          : article,
      ),
    });

    expect(screen.queryByTestId('story-hero')).toBeNull();
    expect(screen.queryByTestId('photo-caption')).toBeNull();
    expect(fontSize(screen.getByRole('header', { name: budget.title }))).toBe(
      28,
    );
    expect(screen.queryAllByTestId('story-image')).toHaveLength(0);
  });

  test("a hidden Outlet's image: no hero, never requested, its row keeps the placeholder (#244)", async () => {
    await renderHeader(withImage, undefined, {
      'le-figaro': { display: 'hidden', withdrawn: [] },
    });

    expect(screen.queryByTestId('story-hero')).toBeNull();
    expect(screen.queryAllByTestId('story-image')).toHaveLength(0);
    // The headline stays in the list, over the placeholder mark.
    const figaro = budget.articles.find((a) => a.outletId === 'le-figaro')!;
    expect(screen.getByText(figaro.headline)).toBeTruthy();
    expect(
      screen.getAllByTestId('image-fallback', { includeHiddenElements: true }),
    ).toHaveLength(budget.articles.length);
  });

  test('a Withdrawn image: never requested, the cover falls to the next image (#244)', async () => {
    const withdrawn = 'https://img.example/budget.jpg';
    await renderHeader(
      {
        ...withImage,
        articles: withImage.articles.map((article) =>
          article.outletId === 'le-monde'
            ? { ...article, imageUrl: 'https://img.example/next.jpg' }
            : article,
        ),
      },
      undefined,
      { 'le-figaro': { display: 'shown', withdrawn: [withdrawn] } },
    );

    const requested = screen
      .getAllByTestId('story-image')
      .map((image) => image.props.source[0].uri);
    expect(requested).not.toContain(withdrawn);
    expect(
      within(screen.getByTestId('story-hero')).getByTestId('story-image').props
        .source[0].uri,
    ).toBe('https://img.example/next.jpg');
    expect(screen.getByLabelText('Crédit photo : Le Monde')).toBeTruthy();
  });

  test('the title scales with Dynamic Type, uncapped', async () => {
    await renderHeader(budget);

    const title = screen.getByRole('header', { name: budget.title });
    expect(title.props.maxFontSizeMultiplier).toBeUndefined();
  });

  test('no section, no label', async () => {
    await renderHeader({ ...budget, section: undefined });

    expect(screen.queryByText('Politique')).toBeNull();
    expect(screen.getByRole('header', { name: budget.title })).toBeTruthy();
  });

  test('the coverage line: Couverture rate, media count, spoken as the card speaks', async () => {
    await renderHeader(budget);

    expect(screen.getByText('67\u202f% gauche')).toBeTruthy();
    expect(screen.getByText('3 médias')).toBeTruthy();
    // Spoken over the 4 Outlets the snapshot carries, as on the cards.
    expect(
      screen.getByLabelText(
        'Couverture : 3 médias sur 4 — 2 gauche, 0 centre, 1 droite',
      ),
    ).toBeTruthy();
  });

  test('the Exposition mode reads its own dominant rate', async () => {
    await renderHeader(budget, exposure);

    expect(screen.getByText('54\u202f% gauche')).toBeTruthy();
    expect(screen.queryByText('67\u202f% gauche')).toBeNull();
  });

  test('the bar is 96 pt wide', async () => {
    await renderHeader(budget);

    const bar = screen.getByTestId('coverage-segment-gauche', {
      includeHiddenElements: true,
    }).parent;
    expect(StyleSheet.flatten(bar?.props.style).width).toBe(96);
  });

  test('a Blindspot shows its pill, and is spoken', async () => {
    await renderHeader(budget);

    expect(screen.getByText('Angle mort')).toBeTruthy();
    expect(
      screen.getByLabelText('Aucun média centre ne semble couvrir ce sujet'),
    ).toBeTruthy();
  });

  test('no Blindspot when every group reports', async () => {
    await renderHeader({
      ...budget,
      articles: [
        ...budget.articles,
        { ...budget.articles[0], id: 'centre-1', outletId: 'le-centre' },
      ],
    });

    expect(screen.queryByText('Angle mort')).toBeNull();
  });

  test('published and updated in the same minute: the stamp once', async () => {
    fakeNow('2026-11-10T20:00:00Z');
    await renderHeader({ ...budget, articles: [] });

    expect(screen.getByText('Publié aujourd’hui à 09h15')).toBeTruthy();
  });

  test('published and updated the same day: the day once, then only the clock', async () => {
    fakeNow('2026-11-10T20:00:00Z');
    await renderHeader({
      ...budget,
      articles: [
        { ...budget.articles[0], publishedAt: '2026-11-10T16:45:00Z' },
      ],
    });

    expect(
      screen.getByText('Publié aujourd’hui à 09h15\u2003mis à jour à 17h45'),
    ).toBeTruthy();
  });

  test('published and updated on different days: each half carries its day', async () => {
    fakeNow('2026-11-11T20:00:00Z');
    await renderHeader({
      ...budget,
      articles: [
        { ...budget.articles[0], publishedAt: '2026-11-11T07:00:00Z' },
      ],
    });

    expect(
      screen.getByText(
        'Publié hier à 09h15\u2003mis à jour aujourd’hui à 08h00',
      ),
    ).toBeTruthy();
  });
});

// --- The coverage chronology (issue #224) -----------------------------------

describe('the coverage chronology (issue #224)', () => {
  test('sits between the Article heading and the list', async () => {
    await renderHeader(budget);

    const markers = collectMarkers(screen.toJSON() as MarkerNode);
    expect(markers).toContain('3 articles');
    const chart = markers.indexOf('activity-chart');
    expect(chart).toBeGreaterThan(markers.indexOf('3 articles'));
    expect(chart).toBeLessThan(markers.indexOf('article-list'));
  });

  test('absent when the Story carries no activity', async () => {
    await renderHeader({ ...budget, activity: undefined });

    expect(screen.queryByTestId('activity-chart')).toBeNull();
    expect(screen.getByTestId('article-list')).toBeTruthy();
  });
});

// --- Pull-to-refresh on the story page (issue #225) ----------------------

const NEWEST = '2099-01-01T00:00:00.000Z';

/** The pull, as the native RefreshControl fires it. */
async function pull() {
  const control = screen.getByTestId('story-body').props.refreshControl;
  await act(async () => {
    control.props.onRefresh();
  });
}

function withBudgetTitle(snapshot: EditionSnapshot, title: string) {
  const budget = snapshot.edition.stories.find((s) => s.slug === SLUG);
  const fresh = { ...budget, title, summarizedAt: NEWEST } as StoryModel;
  return {
    fresh,
    snapshot: {
      ...snapshot,
      edition: {
        ...snapshot.edition,
        stories: snapshot.edition.stories.map((s) =>
          s.slug === SLUG ? fresh : s,
        ),
      },
    } as EditionSnapshot,
  };
}

function pullClient(opts: {
  forced: () => Promise<unknown>;
  resolve?: () => Promise<StoryResolution>;
  cached?: StoryModel | null;
}) {
  return {
    readCache: jest.fn().mockResolvedValue(cachedSnapshot),
    revalidate: jest.fn((arg?: { force?: boolean }) =>
      arg?.force
        ? opts.forced()
        : Promise.resolve({ kind: 'unchanged', snapshot: cachedSnapshot }),
    ),
    readStoryCache: jest.fn().mockResolvedValue(opts.cached ?? null),
    resolveStory: jest.fn(opts.resolve ?? (async () => ({ kind: 'gone' }))),
  } as unknown as EditionClient & {
    resolveStory: jest.Mock;
    revalidate: jest.Mock;
  };
}

describe('pull-to-refresh on the story page (issue #225)', () => {
  test('a pull re-pins to the fresh Edition’s copy and records it as read', async () => {
    const { fresh, snapshot } = withBudgetTitle(
      cachedSnapshot,
      'Titre tout neuf',
    );
    const storage = baselineStorage();
    const client = pullClient({
      forced: async () => ({ kind: 'fresh', snapshot }),
    });
    await render(storyTree(DAY, SLUG, client, storage));
    await waitFor(() => screen.getAllByText(/budget 2027/i));

    await pull();

    await waitFor(() => screen.getAllByText('Titre tout neuf'));
    expect(client.resolveStory).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(storage.stories()[fresh.id]?.readSummarizedAt).toBe(
        Date.parse(NEWEST),
      ),
    );
  });

  test('a pull asks the site when the fresh Edition dropped the path', async () => {
    const emptied: EditionSnapshot = {
      ...cachedSnapshot,
      edition: {
        ...cachedSnapshot.edition,
        stories: [],
        feedStories: [],
        latestStories: [],
      },
    };
    const { fresh } = withBudgetTitle(cachedSnapshot, 'Titre du site');
    const client = pullClient({
      forced: async () => ({ kind: 'fresh', snapshot: emptied }),
      resolve: async () => ({ kind: 'found', story: fresh }),
    });
    await render(storyTree(DAY, SLUG, client));
    await waitFor(() => screen.getAllByText(/budget 2027/i));

    await pull();

    await waitFor(() => screen.getAllByText('Titre du site'));
    expect(client.resolveStory).toHaveBeenCalledWith(DAY, SLUG, emptied);
  });

  test.each([
    ['gone', async () => ({ kind: 'gone' }) as StoryResolution],
    ['unavailable', async () => ({ kind: 'unavailable' }) as StoryResolution],
    [
      'a throw',
      async (): Promise<StoryResolution> => {
        throw new Error('boom');
      },
    ],
  ])('a pull keeps the copy on %s', async (_name, resolve) => {
    const emptied: EditionSnapshot = {
      ...cachedSnapshot,
      edition: {
        ...cachedSnapshot.edition,
        stories: [],
        feedStories: [],
        latestStories: [],
      },
    };
    const client = pullClient({
      forced: async () => ({ kind: 'fresh', snapshot: emptied }),
      resolve,
    });
    await render(storyTree(DAY, SLUG, client));
    await waitFor(() => screen.getAllByText(/budget 2027/i));

    await pull();
    await waitFor(() => expect(client.resolveStory).toHaveBeenCalled());

    expect(screen.getAllByText(/budget 2027/i).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('story-gone')).toBeNull();
    expect(screen.queryByTestId('story-unavailable')).toBeNull();
  });

  test('a pull keeps the copy when the Edition round throws', async () => {
    const client = pullClient({
      forced: async () => {
        throw new Error('offline');
      },
    });
    await render(storyTree(DAY, SLUG, client));
    await waitFor(() => screen.getAllByText(/budget 2027/i));

    await pull();

    expect(screen.getAllByText(/budget 2027/i).length).toBeGreaterThan(0);
  });

  test('a Story from its own artifact is refreshed through resolveStory alone', async () => {
    const client = pullClient({
      forced: async () => {
        throw new Error('must not refresh the Edition');
      },
      cached: offStory('Avant'),
      resolve: async () => ({ kind: 'found', story: offStory('Après') }),
    });
    await render(storyTree(OFF_DAY, OFF_SLUG, client));
    await waitFor(() => screen.getByText('Après'));

    client.resolveStory.mockResolvedValue({
      kind: 'found',
      story: offStory('Encore après'),
    });
    await pull();

    await waitFor(() => screen.getByText('Encore après'));
    expect(client.revalidate).not.toHaveBeenCalledWith({ force: true });
  });

  test('a background refresh still never re-pins', async () => {
    const { snapshot } = withBudgetTitle(cachedSnapshot, 'Titre tout neuf');
    let land!: (r: unknown) => void;
    const client = pullClient({ forced: async () => ({}) });
    client.revalidate.mockReturnValue(
      new Promise((resolve) => {
        land = resolve;
      }),
    );
    await render(storyTree(DAY, SLUG, client));
    await waitFor(() => screen.getAllByText(/budget 2027/i));
    await act(async () => land({ kind: 'fresh', snapshot }));

    expect(screen.queryByText('Titre tout neuf')).toBeNull();
  });
});
