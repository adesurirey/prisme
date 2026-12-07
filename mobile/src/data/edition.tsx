/**
 * The Edition as app-level state (issues #179, #202): one store at the
 * root, read by every screen through `useEdition`. The disk cache is read
 * once per launch and revalidated in the background; pull-to-refresh and
 * the return to the foreground go through the same door. Whatever happens
 * on the network, a rendered Edition stays rendered — `builtAt` carries
 * the honesty stamp.
 */

import type { Story } from '@prisme/domain';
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
import { AppState } from 'react-native';

import type {
  EditionClient,
  EditionSnapshot,
  Revalidation,
  StoryResolution,
} from './edition-client';
import { editionClient } from './runtime';

export type EditionPhase =
  /** No artifact yet: nothing was cached and nothing has arrived. */
  | { status: 'loading' }
  /** An Edition plus its Outlets, with the builtAt to stamp it with. */
  | { status: 'ready'; snapshot: EditionSnapshot }
  /** Cold open, total failure: nothing to render. Pull to retry. */
  | { status: 'error' };

export interface EditionStore {
  phase: EditionPhase;
  /** True once the disk-cache read has finished (hit or miss) — what the
   *  boot gate waits on. */
  cacheReady: boolean;
  /** True while a pull-to-refresh round runs — the spinner's state. */
  refreshing: boolean;
  /** Pull-to-refresh: force a revalidation round now. Resolves with the
   *  snapshot current once it ends (null when there is none). */
  refresh: () => Promise<EditionSnapshot | null>;
  /** A Story's disk copy, instantly (issue #208) — null when none. */
  readStoryCache: (storyDay: string, slug: string) => Promise<Story | null>;
  /** Open any published Story by its web path (issue #208): the Edition's
   *  copy when the current snapshot carries it, else the Story's own
   *  artifact. Screens reach Story data through this one door. */
  resolveStory: (storyDay: string, slug: string) => Promise<StoryResolution>;
}

const EditionContext = createContext<EditionStore | null>(null);

export function EditionProvider({
  children,
  client = editionClient,
}: {
  children: ReactNode;
  client?: EditionClient;
}) {
  const [phase, setPhase] = useState<EditionPhase>({ status: 'loading' });
  const [cacheReady, setCacheReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // Whether any snapshot was ever rendered — a later 'unavailable' must not
  // evict it.
  const renderedRef = useRef(false);

  /** What one revalidation round means for the rendered phase: a `200`
   *  re-renders, a failure keeps what is rendered, and 'unavailable' only
   *  lands when nothing was ever rendered. */
  const apply = useCallback((result: Revalidation) => {
    if (result.kind === 'fresh') {
      renderedRef.current = true;
      setPhase({ status: 'ready', snapshot: result.snapshot });
    } else if (result.kind === 'unavailable' && !renderedRef.current) {
      setPhase({ status: 'error' });
    }
    // 'unchanged' and 'kept': what is rendered stays rendered.
  }, []);

  // Launch: the disk cache once, then the background round.
  useEffect(() => {
    let active = true;

    (async () => {
      const cached = await client.readCache();
      if (!active) return;
      // A round that already landed (a foreground resume racing the
      // launch) is fresher than the disk: never overwrite it.
      if (cached != null && !renderedRef.current) {
        renderedRef.current = true;
        setPhase({ status: 'ready', snapshot: cached });
      }
      setCacheReady(true);

      const result = await client.revalidate();
      if (active) apply(result);
    })().catch(() => {
      if (!active) return;
      setCacheReady(true);
      if (!renderedRef.current) setPhase({ status: 'error' });
    });

    return () => {
      active = false;
    };
  }, [client, apply]);

  // Resume: a phone that wakes the app hours later revalidates at once.
  // Not forced — the client shares any round already in flight.
  useEffect(() => {
    let active = true;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      client
        .revalidate()
        .then((result) => {
          if (active) apply(result);
        })
        .catch(() => undefined); // a failure keeps what is rendered
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [client, apply]);

  // The Story door resolves against the snapshot current at call time,
  // through a ref (see resolveStory below).
  const snapshotRef = useRef<EditionSnapshot | null>(null);
  snapshotRef.current = phase.status === 'ready' ? phase.snapshot : null;

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const result = await client.revalidate({ force: true });
      apply(result);
      // Synchronously, so a Story lookup right after the pull already
      // reads the fresh Edition, not the one the next render will drop.
      if (result.kind === 'fresh') snapshotRef.current = result.snapshot;
      return snapshotRef.current;
    } finally {
      setRefreshing(false);
    }
  }, [client, apply]);

  // The Story door resolves against the snapshot current at call time,
  // through a ref: its identity never changes, so a screen's effect is
  // not re-run by every Edition refresh.

  const readStoryCache = useCallback(
    (storyDay: string, slug: string) => client.readStoryCache(storyDay, slug),
    [client],
  );
  const resolveStory = useCallback(
    (storyDay: string, slug: string) =>
      client.resolveStory(storyDay, slug, snapshotRef.current),
    [client],
  );

  const value = useMemo<EditionStore>(
    () => ({
      phase,
      cacheReady,
      refreshing,
      refresh,
      readStoryCache,
      resolveStory,
    }),
    [phase, cacheReady, refreshing, refresh, readStoryCache, resolveStory],
  );

  return (
    <EditionContext.Provider value={value}>{children}</EditionContext.Provider>
  );
}

export function useEdition(): EditionStore {
  const value = useContext(EditionContext);
  if (value == null) {
    throw new Error('useEdition needs an EditionProvider above it in the tree');
  }
  return value;
}
