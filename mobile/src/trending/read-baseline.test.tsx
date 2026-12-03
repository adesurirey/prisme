import { BASELINE_VERSION, READ_RETENTION_MS } from '@prisme/domain';
import {
  act,
  render,
  renderHook,
  waitFor,
} from '@testing-library/react-native';
import { type ReactNode, useEffect } from 'react';

import {
  READ_BASELINE_STORAGE_KEY,
  ReadBaselineProvider,
  type ReadBaselineStorage,
  useReadBaseline,
} from './read-baseline';

function memoryStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => Promise.resolve(store.get(key) ?? null),
    setItem: (key: string, value: string) => {
      store.set(key, value);
      return Promise.resolve();
    },
    stored: () => {
      const raw = store.get(READ_BASELINE_STORAGE_KEY);
      return raw == null ? null : JSON.parse(raw);
    },
  };
}

function blob(stories: Record<string, [number | null, number]>) {
  return JSON.stringify({
    version: BASELINE_VERSION,
    stories: Object.fromEntries(
      Object.entries(stories).map(([id, [readSummarizedAt, readAt]]) => [
        id,
        { readSummarizedAt, readAt },
      ]),
    ),
  });
}

function setup(storage: ReadBaselineStorage = memoryStorage()) {
  return renderHook(() => useReadBaseline(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <ReadBaselineProvider storage={storage}>{children}</ReadBaselineProvider>
    ),
  });
}

describe('useReadBaseline (issue #210, ADR-0045)', () => {
  test('is not ready until the stored baseline is read', async () => {
    let finishRead!: (value: string | null) => void;
    const pending = {
      getItem: () =>
        new Promise<string | null>((resolve) => {
          finishRead = resolve;
        }),
      setItem: () => Promise.resolve(),
    };
    const { result } = await setup(pending);

    expect(result.current.ready).toBe(false);
    expect(result.current.trending([{ id: 'a', summarizedAt: 2 }]).size).toBe(
      0,
    );

    await act(async () => finishRead(blob({ a: [1, Date.now()] })));
    expect(result.current.ready).toBe(true);
    expect([
      ...result.current.trending([{ id: 'a', summarizedAt: 2 }]),
    ]).toEqual(['a']);
  });

  test('a broken storage still becomes ready, with nothing badged', async () => {
    const broken = {
      getItem: () => Promise.reject(new Error('boom')),
      setItem: () => Promise.reject(new Error('boom')),
    };
    const { result } = await setup(broken);

    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.trending([{ id: 'a', summarizedAt: 2 }]).size).toBe(
      0,
    );
  });

  test('a blob of another version is dropped unread', async () => {
    const storage = memoryStorage({
      [READ_BASELINE_STORAGE_KEY]: JSON.stringify({
        version: BASELINE_VERSION - 1,
        stories: { a: { readSummarizedAt: 1, readAt: Date.now() } },
      }),
    });
    const { result } = await setup(storage);

    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.trending([{ id: 'a', summarizedAt: 2 }]).size).toBe(
      0,
    );
  });

  test('a recorded read persists the shared blob and clears the badge at once', async () => {
    const storage = memoryStorage({
      [READ_BASELINE_STORAGE_KEY]: blob({ a: [1, Date.now()] }),
    });
    const { result } = await setup(storage);
    await waitFor(() => expect(result.current.ready).toBe(true));
    const listed = [{ id: 'a', summarizedAt: 5 }];
    expect(result.current.trending(listed).has('a')).toBe(true);

    await act(async () => result.current.recordRead('a', 5));

    expect(result.current.trending(listed).has('a')).toBe(false);
    expect(storage.stored().version).toBe(BASELINE_VERSION);
    expect(storage.stored().stories.a.readSummarizedAt).toBe(5);
  });

  test('a stale render after a fresh one never brings the badge back', async () => {
    const storage = memoryStorage();
    const { result } = await setup(storage);
    await waitFor(() => expect(result.current.ready).toBe(true));

    await act(async () => result.current.recordRead('a', 9));
    await act(async () => result.current.recordRead('a', 4));

    expect(storage.stored().stories.a.readSummarizedAt).toBe(9);
    expect(result.current.trending([{ id: 'a', summarizedAt: 9 }]).size).toBe(
      0,
    );
  });

  test('a read recorded before the baseline has loaded lands on top of it', async () => {
    const storage = memoryStorage({
      [READ_BASELINE_STORAGE_KEY]: blob({ old: [1, Date.now()] }),
    });
    const { result } = await setup(storage);

    await act(async () => result.current.recordRead('fresh', 3));
    expect(result.current.ready).toBe(true);
    await waitFor(() =>
      expect(Object.keys(storage.stored().stories).sort()).toEqual([
        'fresh',
        'old',
      ]),
    );
  });

  test('a read recorded by a child as the provider mounts lands on top of the stored baseline', async () => {
    const storage = memoryStorage({
      [READ_BASELINE_STORAGE_KEY]: blob({ old: [1, Date.now()] }),
    });
    function RecordOnMount() {
      const { recordRead } = useReadBaseline();
      useEffect(() => recordRead('first', 3), [recordRead]);
      return null;
    }
    await render(
      <ReadBaselineProvider storage={storage}>
        <RecordOnMount />
      </ReadBaselineProvider>,
    );

    await waitFor(() =>
      expect(Object.keys(storage.stored().stories).sort()).toEqual([
        'first',
        'old',
      ]),
    );
  });

  test('prunes entries read more than 7 days ago on write', async () => {
    const storage = memoryStorage({
      [READ_BASELINE_STORAGE_KEY]: blob({
        stale: [1, Date.now() - READ_RETENTION_MS - 60_000],
        kept: [1, Date.now()],
      }),
    });
    const { result } = await setup(storage);
    await waitFor(() => expect(result.current.ready).toBe(true));

    await act(async () => result.current.recordRead('new', 2));

    expect(Object.keys(storage.stored().stories).sort()).toEqual([
      'kept',
      'new',
    ]);
  });
});
