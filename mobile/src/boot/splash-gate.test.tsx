import { act, render, renderHook } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';

import { EditionProvider } from '@/data/edition';
import type { EditionClient } from '@/data/edition-client';
import { ModeProvider } from '@/mode/mode';
import { SPLASH_TIMEOUT_MS, SplashGate, useSplashGate } from './splash-gate';

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn().mockResolvedValue(true),
  hideAsync: jest.fn().mockResolvedValue(true),
}));

describe('useSplashGate (issue #205)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('holds the splash while the app is not ready', async () => {
    const hide = jest.fn();
    await renderHook(() => useSplashGate(false, hide));

    expect(hide).not.toHaveBeenCalled();
  });

  test('hides the splash once the app is ready', async () => {
    const hide = jest.fn();
    const { rerender } = await renderHook(
      ({ ready }: { ready: boolean }) => useSplashGate(ready, hide),
      { initialProps: { ready: false } },
    );

    await rerender({ ready: true });

    expect(hide).toHaveBeenCalledTimes(1);
  });

  test('hides immediately when ready on the first render', async () => {
    const hide = jest.fn();
    await renderHook(() => useSplashGate(true, hide));

    expect(hide).toHaveBeenCalledTimes(1);
  });

  test('a hung read never traps the app: the timeout hides it anyway', async () => {
    const hide = jest.fn();
    await renderHook(() => useSplashGate(false, hide));

    await act(async () => {
      jest.advanceTimersByTime(SPLASH_TIMEOUT_MS - 1);
    });
    expect(hide).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(hide).toHaveBeenCalledTimes(1);
  });

  test('hides once only: readiness after the timeout does not hide again', async () => {
    const hide = jest.fn();
    const { rerender } = await renderHook(
      ({ ready }: { ready: boolean }) => useSplashGate(ready, hide),
      { initialProps: { ready: false } },
    );

    await act(async () => {
      jest.advanceTimersByTime(SPLASH_TIMEOUT_MS);
    });
    await rerender({ ready: true });

    expect(hide).toHaveBeenCalledTimes(1);
  });

  test('readiness cancels the timeout', async () => {
    const hide = jest.fn();
    const { rerender } = await renderHook(
      ({ ready }: { ready: boolean }) => useSplashGate(ready, hide),
      { initialProps: { ready: false } },
    );

    await rerender({ ready: true });
    await act(async () => {
      jest.advanceTimersByTime(SPLASH_TIMEOUT_MS * 2);
    });

    expect(hide).toHaveBeenCalledTimes(1);
  });
});

describe('SplashGate (issue #205)', () => {
  const hideAsync = SplashScreen.hideAsync as jest.Mock;

  beforeEach(() => hideAsync.mockClear());

  /** A promise the test settles by hand — a read that is still running. */
  function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((r) => {
      resolve = r;
    });
    return { promise, resolve };
  }

  function mount(
    getItem: () => Promise<string | null>,
    readCache: () => Promise<null>,
  ) {
    const storage = { getItem, setItem: () => Promise.resolve() };
    const client = {
      readCache,
      revalidate: () => new Promise(() => undefined),
    } as unknown as EditionClient;
    return render(
      <ModeProvider storage={storage}>
        <EditionProvider client={client}>
          <SplashGate />
        </EditionProvider>
      </ModeProvider>,
    );
  }

  test('releases only once both the mode and the cache reads resolved', async () => {
    const mode = deferred<string | null>();
    const cache = deferred<null>();
    await mount(
      () => mode.promise,
      () => cache.promise,
    );
    expect(hideAsync).not.toHaveBeenCalled();

    await act(async () => cache.resolve(null));
    expect(hideAsync).not.toHaveBeenCalled(); // mode still reading

    await act(async () => mode.resolve('exposure'));
    expect(hideAsync).toHaveBeenCalledTimes(1);
  });

  test('stays up while only the cache is pending, then releases', async () => {
    const cache = deferred<null>();
    await mount(
      () => Promise.resolve(null),
      () => cache.promise,
    );
    expect(hideAsync).not.toHaveBeenCalled(); // mode ready, cache pending

    await act(async () => cache.resolve(null));
    expect(hideAsync).toHaveBeenCalledTimes(1);
  });
});
