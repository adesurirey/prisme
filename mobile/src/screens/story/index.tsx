/**
 * The story screen (issues #199, #204, #208, #221): the chrome — back,
 * mode, share — over the scrolling body (StoryBody; its header — hero,
 * title, coverage, published line — is #221, the rest is #182). The
 * Story is opened by its Story address (`storyAddress`, @prisme/domain:
 * the page path `/<storyDay>/<slug>/`), and resolves through the same
 * `useEdition` door every screen reads (issue #179): the Edition
 * snapshot first, then the Story's own artifact (any Story the site
 * publishes opens, not only the Edition's ~70).
 *
 * Pinned on open: the first Story resolved for this path is kept for the
 * screen's lifetime, so an hourly refresh that drops it from the Edition
 * never empties the page someone is reading — and a Story displayed from
 * its own artifact is never swapped for the Edition's copy when the
 * Edition later carries it. The one quiet exception is a Story fetched
 * from the site itself: its cached copy shows at once and the revalidated
 * one replaces it (new Articles joining a Live Story). A pull-to-refresh
 * (issue #225) is the reader's explicit ask for the newest copy and the
 * only other thing that re-pins: it never empties the page.
 *
 * States: nothing is said while the Edition or the Story is still being
 * looked up (no not-found flash); `gone` (the site answered 404 — deleted
 * or absorbed by a merge) and `unavailable` (no network, nothing cached; a
 * failed cold open too) both keep « Lire sur leprisme.info », never a dead
 * end, and never an automatic jump to the browser.
 *
 * Every version the screen renders counts as a read (issue #210,
 * ADR-0045): the disk copy shows instantly and records, the fresh copy
 * follows and records — the baseline's max rule keeps the newest.
 *
 * The share pill carries the public URL from the path itself, so it works
 * from the first frame and on the dead-end states alike.
 */

import {
  parseSummarizedAt,
  type Story as StoryModel,
  storyAddress,
} from '@prisme/domain';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { ScreenHeader } from '@/chrome/ScreenHeader';
import { useEdition } from '@/data/edition';
import { ARTIFACT_BASE_URL } from '@/data/site';
import { findStory } from '@/data/story';
import { useTheme } from '@/theme';
import { useReadBaseline } from '@/trending/read-baseline';

import { StoryBody } from './StoryBody';

/** What the Story's own artifact said, for a path the Edition lacks. */
type Remote =
  | { kind: 'pending' }
  | { kind: 'found'; story: StoryModel }
  | { kind: 'gone' }
  | { kind: 'unavailable' };

const DEAD_ENDS = {
  gone: {
    testID: 'story-gone',
    message: 'Ce sujet n’est plus publié sur leprisme.info.',
  },
  unavailable: {
    testID: 'story-unavailable',
    message:
      'Impossible de charger ce sujet. Vérifiez votre connexion et réessayez.',
  },
} as const;

export function Story({ day, slug }: { day: string; slug: string }) {
  const { phase, refresh, readStoryCache, resolveStory } = useEdition();
  const router = useRouter();
  const theme = useTheme();

  const live =
    phase.status === 'ready'
      ? findStory(day, slug, phase.snapshot.edition)
      : null;
  const [remote, setRemote] = useState<Remote>({ kind: 'pending' });
  // Set once, during render: React re-renders at once, before paint. Once
  // the site's own copy is on screen the Edition never takes over.
  const [pinned, setPinned] = useState<StoryModel | null>(null);
  if (pinned == null && live != null && remote.kind !== 'found') {
    setPinned(live);
  }

  // The Edition (cached or fresh) does not carry the path: ask the site
  // for the Story itself — cached copy first, then the revalidated one.
  // An Edition hit never gets here: no extra request on the common path.
  const liveRef = useRef(live);
  liveRef.current = live;
  const editionStatus = phase.status;
  useEffect(() => {
    if (editionStatus === 'loading' || liveRef.current != null) return;
    // No Edition snapshot at all: nothing to render a Story against.
    if (editionStatus === 'error') return;
    let active = true;
    (async () => {
      const cached = await readStoryCache(day, slug);
      if (active && cached != null) setRemote({ kind: 'found', story: cached });
      const result = await resolveStory(day, slug);
      if (!active) return;
      setRemote(
        result.kind === 'found'
          ? { kind: 'found', story: result.story }
          : { kind: result.kind },
      );
    })().catch(() => {
      if (active) setRemote({ kind: 'unavailable' });
    });
    return () => {
      active = false;
    };
  }, [day, slug, editionStatus, readStoryCache, resolveStory]);

  // Pull-to-refresh (issue #225): the reader's explicit ask for the newest
  // copy — the only thing besides the first resolve that re-pins. Anything
  // but a fresh copy keeps what is shown: a pull never empties the page.
  const [pulling, setPulling] = useState(false);
  const onPull = async () => {
    setPulling(true);
    try {
      let fresh: StoryModel | null = null;
      if (pinned != null && remote.kind !== 'found') {
        const snapshot = await refresh();
        if (snapshot != null) fresh = findStory(day, slug, snapshot.edition);
      }
      if (fresh == null) {
        const result = await resolveStory(day, slug);
        if (result.kind === 'found') fresh = result.story;
      }
      if (fresh != null) setPinned(fresh);
    } catch {
      // keep the current copy
    } finally {
      setPulling(false);
    }
  };

  const shown = pinned ?? (remote.kind === 'found' ? remote.story : null);
  const deadEnd =
    shown != null
      ? null
      : phase.status === 'error'
        ? DEAD_ENDS.unavailable
        : remote.kind === 'gone' || remote.kind === 'unavailable'
          ? DEAD_ENDS[remote.kind]
          : null;

  // « Faits nouveaux » (issue #210): opening the Story is a read, of
  // each version rendered. Lists never write; the arrival does.
  const { recordRead } = useReadBaseline();
  const shownId = shown?.id;
  const shownSummarizedAt = shown?.summarizedAt;
  useEffect(() => {
    if (shownId == null) return;
    recordRead(shownId, parseSummarizedAt(shownSummarizedAt));
  }, [shownId, shownSummarizedAt, recordRead]);

  // The Outlets the coverage reads against — the snapshot's, whichever
  // copy of the Story is on screen.
  const snapshotOutlets =
    phase.status === 'ready' ? phase.snapshot.outlets : null;
  const outletsById = useMemo(
    () => new Map((snapshotOutlets ?? []).map((o) => [o.id, o])),
    [snapshotOutlets],
  );
  // The page has left its top — Android's bar shows its hairline.
  const [scrolled, setScrolled] = useState(false);

  // The Story page on the static site — what the share sheet offers
  // (issue #199) and what « Lire sur leprisme.info » opens (issue #204).
  const webUrl = `${ARTIFACT_BASE_URL}${storyAddress({ storyDay: day, slug }).page}`;

  return (
    <View style={[styles.container, { backgroundColor: theme.canvas }]}>
      {deadEnd != null ? (
        <View style={styles.body} testID={deadEnd.testID}>
          <Text style={[styles.message, { color: theme.ink }]}>
            {deadEnd.message}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void Linking.openURL(webUrl).catch(() => undefined)}
            style={[styles.button, { borderColor: theme.line }]}
          >
            <Text style={[styles.buttonLabel, { color: theme.ink }]}>
              Lire sur leprisme.info
            </Text>
          </Pressable>
        </View>
      ) : shown != null ? (
        <StoryBody
          story={shown}
          outletsById={outletsById}
          onScrolledChange={setScrolled}
          refreshing={pulling}
          onRefresh={() => void onPull()}
        />
      ) : (
        // Still being looked up: nothing is said (no not-found flash).
        <View style={styles.body} testID="story-pending" />
      )}
      {/* The chrome renders last — RN hit-tests later siblings first,
          so the pills win presses over the body beneath them (the
          home's own ordering, issue #196). */}
      <ScreenHeader
        onBack={() => router.back()}
        shareUrl={webUrl}
        mode
        scrolled={scrolled}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 16,
  },
  message: { fontSize: 18, lineHeight: 26, textAlign: 'center' },
  button: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  buttonLabel: { fontSize: 15, fontWeight: '600' },
});
