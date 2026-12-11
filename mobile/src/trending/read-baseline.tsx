/**
 * The « Faits nouveaux » read baseline as app-level state (issue #210,
 * ADR-0045): one provider at the root, like the mode. The pure core —
 * storage key, blob format and version, write rule, eligibility,
 * retention — is `@prisme/domain`'s trending.ts, shared with the web;
 * this file is the AsyncStorage and React side.
 *
 * Loaded once at launch; nothing badges until it has. Opening a Story
 * records a read (`recordRead`); lists only read. A read recorded before
 * the load finishes (a deep link opening straight on a Story) queues
 * behind it, so it lands on top of the stored baseline instead of
 * replacing it. Badges are a pure function of the listed Stories and the
 * baseline — no visit concept, no session window.
 */

import {
  parseBaseline,
  READ_BASELINE_KEY,
  type ReadBaseline,
  recordRead as recordReadInto,
  serializeBaseline,
  type TrendingStory,
  trendingIds,
} from '@prisme/domain';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

/** The storage seam the provider reads and writes through. */
export interface ReadBaselineStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

/** Read the stored baseline; a broken storage reads as no baseline. */
async function readBaseline(
  storage: ReadBaselineStorage,
): Promise<ReadBaseline | null> {
  try {
    return parseBaseline(await storage.getItem(READ_BASELINE_KEY));
  } catch {
    return null;
  }
}

interface ReadBaselineValue {
  /** True once the stored baseline has been read (or failed to). */
  ready: boolean;
  /** Ids to badge among `stories` — empty until the baseline is ready. */
  trending: (stories: readonly TrendingStory[]) => Set<string>;
  /** Record that the reader opened Story `id`, as rendered with
   *  `summarizedAt` (epoch ms; null when it had none). */
  recordRead: (id: string, summarizedAt: number | null) => void;
}

const ReadBaselineContext = createContext<ReadBaselineValue | null>(null);

export function ReadBaselineProvider({
  children,
  storage = AsyncStorage,
}: {
  children: ReactNode;
  storage?: ReadBaselineStorage;
}) {
  const [baseline, setBaseline] = useState<ReadBaseline | null>(null);
  const [ready, setReady] = useState(false);
  // Reads apply strictly in order, the first one after the load: each
  // works from the latest baseline, never from a stale state snapshot.
  const latest = useRef<ReadBaseline | null>(null);
  const queue = useRef<Promise<void> | null>(null);
  const active = useRef(true);

  // The load starts once, from whichever comes first: the provider's own
  // effect or a child's read (children's effects run before the parent's,
  // so a Story screen mounting with the provider can record first).
  const load = useCallback(() => {
    queue.current ??= readBaseline(storage).then((stored) => {
      latest.current = stored;
      if (!active.current) return;
      setBaseline(stored);
      setReady(true);
    });
    return queue.current;
  }, [storage]);

  useEffect(() => {
    active.current = true;
    load();
    return () => {
      active.current = false;
    };
  }, [load]);

  const recordRead = useCallback(
    (id: string, summarizedAt: number | null) => {
      queue.current = load().then(() => {
        const next = recordReadInto(
          latest.current,
          id,
          summarizedAt,
          Date.now(),
        );
        latest.current = next;
        if (active.current) setBaseline(next);
        // Fire-and-forget: a failed write never breaks the screen.
        storage
          .setItem(READ_BASELINE_KEY, serializeBaseline(next))
          .catch(() => undefined);
      });
    },
    [load, storage],
  );

  const value = useMemo<ReadBaselineValue>(
    () => ({
      ready,
      // Nothing badges before the baseline has loaded, so a wrong badge
      // never flashes.
      trending: (stories) =>
        ready ? new Set(trendingIds(stories, baseline)) : new Set(),
      recordRead,
    }),
    [ready, baseline, recordRead],
  );

  return (
    <ReadBaselineContext.Provider value={value}>
      {children}
    </ReadBaselineContext.Provider>
  );
}

export function useReadBaseline(): ReadBaselineValue {
  const value = useContext(ReadBaselineContext);
  if (value == null) {
    throw new Error(
      'useReadBaseline needs a ReadBaselineProvider above it in the tree',
    );
  }
  return value;
}
