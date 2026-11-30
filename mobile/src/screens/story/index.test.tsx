import type { Edition, Outlet } from '@prisme/domain';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { File } from 'expo-file-system';
import { AppState, type AppStateStatus, Linking, Share } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import fixtureEdition from '@/data/__fixtures__/edition.json';
import fixtureOutlets from '@/data/__fixtures__/outlets.json';
import { EditionProvider } from '@/data/edition';
import type { EditionClient, EditionSnapshot } from '@/data/edition-client';
import { editionCacheDirectory } from '@/data/runtime';
import { ModeProvider } from '@/mode/mode';
import { collectMarkers, type MarkerNode } from '@/test/tree';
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
function storyTree(day: string, slug: string, client?: EditionClient) {
  return (
    <ModeProvider>
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 59, bottom: 34, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 393, height: 852 },
        }}
      >
        <EditionProvider {...(client != null && { client })}>
          <Story key={`${day}/${slug}`} day={day} slug={slug} />
        </EditionProvider>
      </SafeAreaProvider>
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

  test('a path the Edition does not carry shows the no-longer-à-la-une state', async () => {
    await render(storyTree(DAY, 'sujet-disparu'));

    await waitFor(() =>
      expect(screen.getByTestId('story-not-found')).toBeTruthy(),
    );
    expect(screen.getByText('Ce sujet n’est plus à la une.')).toBeTruthy();
    expect(screen.queryByTestId('story-body')).toBeNull();
  });

  test('« Lire sur leprisme.info » opens the web page — and the share pill still works', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    try {
      await render(storyTree(DAY, 'sujet-disparu'));
      await waitFor(() => screen.getByTestId('story-not-found'));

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
    } as unknown as EditionClient;

    await render(storyTree(DAY, SLUG, client));

    await waitFor(() => screen.getByTestId('story-not-found'));
  });

  test('no not-found flash while the Edition is still loading', async () => {
    const client = {
      readCache: jest.fn().mockResolvedValue(null),
      revalidate: jest.fn(() => new Promise(() => undefined)),
    } as unknown as EditionClient;

    await render(storyTree(DAY, SLUG, client));

    expect(screen.queryByTestId('story-not-found')).toBeNull();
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
      expect(screen.getByText(/budget 2027/i)).toBeTruthy();
      expect(screen.queryByTestId('story-not-found')).toBeNull();
    } finally {
      AppState.addEventListener = original;
    }
  });

  test('the chrome renders above the content — the pills win hit-testing', async () => {
    const { toJSON } = await render(storyTree(DAY, SLUG));

    // RN presses land on the topmost later sibling: the header must
    // render AFTER the screen's body, or the pills go dead (the
    // simulator-found bug on the static pages, issue #199).
    const markers = collectMarkers(toJSON() as MarkerNode);
    expect(markers.indexOf('back-button')).toBeGreaterThan(
      markers.indexOf('story-body'),
    );
  });
});
