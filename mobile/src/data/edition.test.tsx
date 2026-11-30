import type { Edition, Outlet } from '@prisme/domain';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import fixtureEdition from './__fixtures__/edition.json';
import fixtureOutlets from './__fixtures__/outlets.json';
import { EditionProvider, useEdition } from './edition';
import type { EditionClient, EditionSnapshot } from './edition-client';

const cachedSnapshot: EditionSnapshot = {
  edition: fixtureEdition as unknown as Edition,
  outlets: fixtureOutlets as unknown as Outlet[],
  builtAt: fixtureEdition.builtAt,
};

const rebuiltSnapshot: EditionSnapshot = {
  ...cachedSnapshot,
  builtAt: '2026-11-11T15:00:00.000Z',
};

function fakeClient(
  overrides: Partial<Pick<EditionClient, 'readCache' | 'revalidate'>>,
): EditionClient {
  return {
    readCache: jest.fn().mockResolvedValue(null),
    revalidate: jest
      .fn()
      .mockResolvedValue({ kind: 'unavailable', error: new Error('unset') }),
    ...overrides,
  } as unknown as EditionClient;
}

function wrapperFor(client: EditionClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <EditionProvider client={client}>{children}</EditionProvider>;
  };
}

function renderStore(client: EditionClient) {
  return renderHook(() => useEdition(), { wrapper: wrapperFor(client) });
}

describe('EditionProvider', () => {
  it('goes loading → ready when a cold open fetches a fresh artifact', async () => {
    const client = fakeClient({
      revalidate: jest.fn().mockResolvedValue({
        kind: 'fresh',
        snapshot: cachedSnapshot,
      }),
    });

    const { result } = await renderStore(client);

    await waitFor(() => expect(result.current.phase.status).toBe('ready'));
    if (result.current.phase.status !== 'ready') return;
    expect(result.current.phase.snapshot.builtAt).toBe(fixtureEdition.builtAt);
    expect(client.revalidate).toHaveBeenCalledTimes(1);
  });

  it('renders the disk cache instantly, then keeps it on 304', async () => {
    const client = fakeClient({
      readCache: jest.fn().mockResolvedValue(cachedSnapshot),
      revalidate: jest.fn().mockResolvedValue({
        kind: 'unchanged',
        snapshot: cachedSnapshot,
      }),
    });

    const { result } = await renderStore(client);

    await waitFor(() => expect(result.current.phase.status).toBe('ready'));
    expect(client.readCache).toHaveBeenCalledTimes(1);
    if (result.current.phase.status !== 'ready') return;
    expect(result.current.phase.snapshot.builtAt).toBe(fixtureEdition.builtAt);
  });

  it('keeps the last good artifact when revalidation fails', async () => {
    const client = fakeClient({
      readCache: jest.fn().mockResolvedValue(cachedSnapshot),
      revalidate: jest.fn().mockResolvedValue({
        kind: 'kept',
        snapshot: cachedSnapshot,
        error: new Error('plane mode'),
      }),
    });

    const { result } = await renderStore(client);

    await waitFor(() => expect(result.current.phase.status).toBe('ready'));
    // One extra render cycle for the failed background revalidation.
    await act(async () => {});
    expect(result.current.phase.status).toBe('ready');
    if (result.current.phase.status !== 'ready') return;
    expect(result.current.phase.snapshot.builtAt).toBe(fixtureEdition.builtAt);
  });

  it('lands on error when a cold open has nothing to render', async () => {
    const client = fakeClient({
      revalidate: jest.fn().mockResolvedValue({
        kind: 'unavailable',
        error: new Error('plane mode'),
      }),
    });

    const { result } = await renderStore(client);

    await waitFor(() => expect(result.current.phase.status).toBe('error'));
  });

  it('pull-to-refresh forces a round and renders what it brings back', async () => {
    const client = fakeClient({
      revalidate: jest.fn().mockResolvedValue({
        kind: 'fresh',
        snapshot: rebuiltSnapshot,
      }),
    });
    const { result } = await renderStore(client);
    await waitFor(() => expect(result.current.phase.status).toBe('ready'));

    await act(async () => {
      await result.current.refresh();
    });

    expect(client.revalidate).toHaveBeenCalledWith({ force: true });
    if (result.current.phase.status !== 'ready') return;
    expect(result.current.phase.snapshot.builtAt).toBe(
      '2026-11-11T15:00:00.000Z',
    );
    expect(result.current.refreshing).toBe(false);
  });

  it('a failed refresh keeps the rendered artifact and lowers the spinner', async () => {
    const client = fakeClient({
      readCache: jest.fn().mockResolvedValue(cachedSnapshot),
      revalidate: jest.fn().mockResolvedValue({
        kind: 'kept',
        snapshot: cachedSnapshot,
        error: new Error('plane mode'),
      }),
    });
    const { result } = await renderStore(client);
    await waitFor(() => expect(result.current.phase.status).toBe('ready'));

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.phase.status).toBe('ready');
    if (result.current.phase.status !== 'ready') return;
    expect(result.current.phase.snapshot.builtAt).toBe(fixtureEdition.builtAt);
    expect(result.current.refreshing).toBe(false);
  });
});

describe('one shared store (issue #202)', () => {
  it('reads the cache and revalidates once for several consumers', async () => {
    const client = fakeClient({
      readCache: jest.fn().mockResolvedValue(cachedSnapshot),
      revalidate: jest
        .fn()
        .mockResolvedValue({ kind: 'unchanged', snapshot: cachedSnapshot }),
    });

    const { result } = await renderHook(
      () => ({ home: useEdition(), story: useEdition() }),
      { wrapper: wrapperFor(client) },
    );

    await waitFor(() => expect(result.current.home.phase.status).toBe('ready'));
    expect(result.current.story.phase).toBe(result.current.home.phase);
    expect(client.readCache).toHaveBeenCalledTimes(1);
    expect(client.revalidate).toHaveBeenCalledTimes(1);
  });

  it('a refresh from one consumer updates what every consumer sees', async () => {
    const client = fakeClient({
      readCache: jest.fn().mockResolvedValue(cachedSnapshot),
      revalidate: jest
        .fn()
        .mockResolvedValueOnce({ kind: 'unchanged', snapshot: cachedSnapshot })
        .mockResolvedValue({ kind: 'fresh', snapshot: rebuiltSnapshot }),
    });
    const { result } = await renderHook(
      () => ({ home: useEdition(), story: useEdition() }),
      { wrapper: wrapperFor(client) },
    );
    await waitFor(() => expect(result.current.home.phase.status).toBe('ready'));

    await act(async () => {
      await result.current.home.refresh();
    });

    const { phase } = result.current.story;
    expect(phase.status === 'ready' && phase.snapshot.builtAt).toBe(
      rebuiltSnapshot.builtAt,
    );
  });

  it('exposes whether the cache read has finished, hit or miss', async () => {
    const miss = fakeClient({});
    const { result } = await renderStore(miss);
    await waitFor(() => expect(result.current.cacheReady).toBe(true));
    expect(result.current.phase.status).not.toBe('ready');
  });

  it('throws outside a provider', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await expect(renderHook(() => useEdition())).rejects.toThrow(
        /EditionProvider/,
      );
    } finally {
      spy.mockRestore();
    }
  });
});

describe('foreground revalidation (issue #202)', () => {
  let emit: (state: AppStateStatus) => void;
  let remove: jest.Mock;

  beforeEach(() => {
    remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _type: string,
      listener: (state: AppStateStatus) => void,
    ) => {
      emit = listener;
      return { remove };
    }) as typeof AppState.addEventListener);
  });

  afterEach(() => jest.restoreAllMocks());

  it('returning to active revalidates in the background and renders a fresh Edition', async () => {
    const client = fakeClient({
      readCache: jest.fn().mockResolvedValue(cachedSnapshot),
      revalidate: jest
        .fn()
        .mockResolvedValueOnce({ kind: 'unchanged', snapshot: cachedSnapshot })
        .mockResolvedValue({ kind: 'fresh', snapshot: rebuiltSnapshot }),
    });
    const { result } = await renderStore(client);
    await waitFor(() => expect(result.current.phase.status).toBe('ready'));
    expect(client.revalidate).toHaveBeenCalledTimes(1);

    await act(async () => emit('background'));
    expect(client.revalidate).toHaveBeenCalledTimes(1);

    await act(async () => emit('active'));

    expect(client.revalidate).toHaveBeenCalledTimes(2);
    // Not a pull-to-refresh: not forced, no spinner.
    expect(client.revalidate).toHaveBeenLastCalledWith();
    expect(result.current.refreshing).toBe(false);
    const { phase } = result.current;
    expect(phase.status === 'ready' && phase.snapshot.builtAt).toBe(
      rebuiltSnapshot.builtAt,
    );
  });

  it('a failed foreground round keeps what is rendered', async () => {
    const client = fakeClient({
      readCache: jest.fn().mockResolvedValue(cachedSnapshot),
      revalidate: jest
        .fn()
        .mockResolvedValueOnce({ kind: 'unchanged', snapshot: cachedSnapshot })
        .mockResolvedValueOnce({
          kind: 'unavailable',
          error: new Error('plane mode'),
        })
        .mockRejectedValue(new Error('boom')),
    });
    const { result } = await renderStore(client);
    await waitFor(() => expect(result.current.phase.status).toBe('ready'));

    await act(async () => emit('active'));
    expect(result.current.phase.status).toBe('ready');

    await act(async () => emit('active'));
    expect(result.current.phase.status).toBe('ready');
  });

  it('a foreground round that lands before the cache read is not overwritten by it', async () => {
    let resolveCache: (snapshot: EditionSnapshot) => void = () => {};
    const client = fakeClient({
      readCache: jest.fn().mockReturnValue(
        new Promise<EditionSnapshot>((resolve) => {
          resolveCache = resolve;
        }),
      ),
      revalidate: jest
        .fn()
        .mockResolvedValue({ kind: 'fresh', snapshot: rebuiltSnapshot }),
    });
    const { result } = await renderStore(client);

    await act(async () => emit('active'));
    await act(async () => resolveCache(cachedSnapshot));

    const { phase } = result.current;
    expect(phase.status === 'ready' && phase.snapshot.builtAt).toBe(
      rebuiltSnapshot.builtAt,
    );
  });

  it('stops listening when the provider unmounts', async () => {
    const client = fakeClient({});
    const view = await renderStore(client);
    await view.unmount();
    expect(remove).toHaveBeenCalled();
  });
});
