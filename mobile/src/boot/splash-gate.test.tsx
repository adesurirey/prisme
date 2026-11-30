import { act, renderHook } from '@testing-library/react-native';

import { SPLASH_TIMEOUT_MS, useSplashGate } from './splash-gate';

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
