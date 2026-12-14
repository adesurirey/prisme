import { type Story, storyAddress, trendingStory } from '@prisme/domain';
import { useRouter } from 'expo-router';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Drawer, useDrawerProgress } from 'react-native-drawer-layout';
import type {
  PagerViewOnPageSelectedEvent,
  PageScrollStateChangedNativeEvent,
} from 'react-native-pager-view';
import PagerView from 'react-native-pager-view';
import Reanimated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Native-driven onScroll on a FlatList requires the Animated wrapper.
// createAnimatedComponent drops the generic — cast the result back so
// pages, refs and renderItem keep their Story typing.
const AnimatedFlatList = Animated.createAnimatedComponent(
  FlatList,
) as unknown as typeof FlatList;

import { StoryCard } from '@/cards/StoryCard';
import { hasHeroImage, StoryHero } from '@/cards/StoryHero';
import { BurgerTile } from '@/chrome/BurgerTile';
import { HomeHeader } from '@/chrome/HomeHeader';
import {
  headerClearance,
  homeContentBottom,
  homeContentTop,
  SWITCHER_BOTTOM_OFFSET,
  TITLE_BLOCK_HEIGHT,
} from '@/chrome/metrics';
import { SortSwitcher } from '@/chrome/SortSwitcher';
import { useEdition } from '@/data/edition';
import { DEFAULT_SORT_INDEX, SORTS, type Sort, sortLists } from '@/sorts';
import { useTheme } from '@/theme';
import { useReadBaseline } from '@/trending/read-baseline';

import { visibleCount } from './batches';

// The data-layer proof surface (issue #179): the Edition client drives the
// home — disk cache rendered instantly, revalidated in the background,
// pull-to-refresh forcing a round. The title and stamp are fixed chrome
// now (amending #196): pinned in HomeHeader over a melting frost, and
// the lists scroll under it. Each Story is a card pushing the story
// route (#195, #211), loaded in batches of 25 as the list nears its
// end, with no count line at the bottom. The first Story of a list renders as the
// hero (issue #212) when it has an image, below the header like any
// row; without an image it stays a card.
// « Faits nouveaux » (issue #210): a card or the hero carries the badge
// when the reader opened the Story and its résumé was rewritten since
// (trendingIds); the Story screen records the reads, lists only read.
// The sorts are pages of one pager (issue #197, amended by the challenge
// comment): a tap on the switcher stays the primary jump, a swipe walks
// the pages, and the landed page resets to its top only once the pager
// settles idle — the spike #192 landmine (scroll-to-top mid-settle
// yanks the page under the finger).
// The burger tile is the drawer (issue #198): the loaded home wraps in
// the standalone right-hand drawer. iOS: back type — the page slides
// aside over the tile. Android: Material's modal drawer — the tile
// slides in over the page and its scrim. Only the home: story and
// static pushes stay untouched above it.

// The corner radius the sliding page rounds to while the tile is
// open — the card edge of the ChatGPT model (issue #198), measured
// off the reference: the arc eats a third of the visible strip.
const PAGE_CARD_RADIUS = 62;

// Android's modal drawer: Material's scrim over the page, and the
// rounding of the drawer's open edge — Material's extra-large corner,
// the mode sheet's own radius.
const ANDROID_SCRIM = 'rgba(0, 0, 0, 0.32)';
const ANDROID_DRAWER_RADIUS = 28;

// How far the light-reflection wash goes at full open (issue #198):
// the content never disappears, it recedes into the paper.
const PAGE_WASH_MAX = 0.4;

/** The « Dernier point » stamp — the rendered artifact's build instant,
 *  hour only, in Paris time like every Prisme date: the point is hourly,
 *  the minutes are noise. */
export function latestPointStamp(builtAt: string): string {
  const clock = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(new Date(builtAt))
    .replace(':', 'h')
    .replace(/h\d+$/, 'h');
  return `Dernier point à ${clock}`;
}

/**
 * The sliding page's card treatment (issue #198, the ChatGPT model):
 * the tile waits behind the page on the same canvas — and as the
 * drawer opens the page's leading edge rounds off, casts a soft drop
 * shadow onto the tile and washes lighter — a sheet of the surface
 * token fading in over everything, so the page reads a step lighter
 * than the tile behind it, opaque card beneath, no see-through. The
 * base is the shared canvas on purpose: the palette's canvas→surface
 * step is invisible in light (~3% luminance) but stark in dark (~70%),
 * so a surface-painted page read as a different screen, not a lifted
 * one. Full-bleed again when closed. Two
 * surfaces, each with one job, and one RN constraint that pins the
 * split: a shadow only renders from the shadow view's own opaque
 * background plus a radius committed to the shadow tree — an animated
 * radius never commits (the first ghost), and a transparent caster
 * alpha-composites its native subtree into square artifacts (the
 * second). So the outer carries the opaque canvas background, the
 * static radius and the shadow; the inner mask clips the content to
 * the same rounding. iOS only: Android's drawer slides over the page
 * and its scrim (Material), the page staying put. Reads the drawer's
 * progress context, so it mounts strictly inside <Drawer> — the
 * home's own body sits above that provider.
 */
function PageCard({
  background,
  wash,
  children,
}: {
  background: string;
  wash: string;
  children: ReactNode;
}) {
  const progress = useDrawerProgress();
  // Paint props only on the outer surface: Reanimated skips committing
  // animated paint styles to the shadow tree (the library's own FIXME),
  // so an animated borderRadius here left UIKit drawing the shadow from
  // a radius-0 square path — the corner ghost. The radius lives as a
  // static style instead (committed once, path always rounded); only
  // the shadow intensity animates. The card itself is opaque canvas;
  // the open-state lift is the surface sheet layered over it — never a
  // translucent card, which would show the drawer through.
  const shadow = useAnimatedStyle(() => ({
    shadowOpacity: interpolate(
      progress.value,
      [0, 1],
      [0, 0.16],
      Extrapolation.CLAMP,
    ),
  }));
  // The light-reflection wash (issue #198): a sheet of the surface
  // token fading in over the page — the card lifts a step lighter than
  // the tile's shared canvas and text and images recede into the
  // paper, the base never going translucent. Inside the
  // mask, so the rounding clips it; pointer-none, so the closed page
  // stays fully interactive.
  const washStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      progress.value,
      [0, 1],
      [0, PAGE_WASH_MAX],
      Extrapolation.CLAMP,
    ),
  }));
  return (
    <Reanimated.View
      style={[
        styles.container,
        styles.pageCardShadow,
        shadow,
        { backgroundColor: background },
      ]}
    >
      <View style={[styles.container, styles.pageCardMask]}>
        {children}
        <Reanimated.View
          pointerEvents="none"
          style={[styles.pageCardWash, { backgroundColor: wash }, washStyle]}
        />
      </View>
    </Reanimated.View>
  );
}

export function Home() {
  const { phase, refreshing, refresh: refreshEdition } = useEdition();
  const refresh = useCallback(async () => {
    await refreshEdition();
  }, [refreshEdition]);
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // The active sort — Brûlant at launch (issue #197); taps and swipes
  // both land here, through the pager's pageSelected echo.
  const [sortIndex, setSortIndex] = useState(DEFAULT_SORT_INDEX);
  // The pager's live position, page plus swipe offset — Android's tab
  // indicator rides it on the UI thread.
  const pagePosition = useSharedValue(DEFAULT_SORT_INDEX);
  // The tile's open state — controlled, so the burger and every close
  // path (scrim, swipe, Android back) land in the one setState.
  const [menuOpen, setMenuOpen] = useState(false);
  // The header's measured title block (issue #203) — grows with the
  // system text size; the lists clear it by what is measured.
  const [headerBlock, setHeaderBlock] = useState(TITLE_BLOCK_HEIGHT);
  // The landed page's list has left its top — Android's top bar
  // collapses and shows its hairline. Each landing resets the page to
  // its top.
  const [scrolled, setScrolled] = useState(false);
  // Batches loaded per sort beyond the first (issue #211) — each list
  // grows on its own, kept across sort switches.
  const [batches, setBatches] = useState<Record<Sort['key'], number>>({
    top: 0,
    brulant: 0,
    nouveau: 0,
  });
  const snapshotOutlets =
    phase.status === 'ready' ? phase.snapshot.outlets : null;
  const outletsById = useMemo(
    () => new Map((snapshotOutlets ?? []).map((o) => [o.id, o])),
    [snapshotOutlets],
  );
  // « Faits nouveaux » (issue #210, ADR-0045): a pure function of the
  // current Edition and the read baseline, recomputed whenever either
  // changes — empty until the baseline has loaded. All three sorts' pools
  // are checked at once: uncapped, no visit concept.
  const { trending } = useReadBaseline();
  const snapshotEdition =
    phase.status === 'ready' ? phase.snapshot.edition : null;
  const trendingIds = useMemo(
    () =>
      snapshotEdition == null
        ? new Set<string>()
        : trending(
            [
              ...snapshotEdition.stories,
              ...snapshotEdition.feedStories,
              ...snapshotEdition.latestStories,
            ].map(trendingStory),
          ),
    [snapshotEdition, trending],
  );
  // Stable, so the memoised cards skip re-rendering on every batch. The
  // route is the Story page's own path (`[day]/[slug]` mirrors the site;
  // Expo Router ignores the trailing slash).
  const openStory = useCallback(
    (story: Story) => router.push(storyAddress(story).page),
    [router],
  );

  // The standalone drawer has no back seam of its own — that lives in
  // the drawer navigator Prisme doesn't use (issue #198): while the
  // tile is open, Android back closes it instead of popping the route.
  useEffect(() => {
    if (!menuOpen) return;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        setMenuOpen(false);
        return true;
      },
    );
    return () => subscription.remove();
  }, [menuOpen]);
  const pagerRef = useRef<PagerView>(null);
  // One list per page — the landed page's list is what the reset
  // scrolls; the pager keeps the neighbours mounted natively.
  const listRefs = useRef<Array<FlatList<Story> | null>>([]);
  const scrollState = useRef<'idle' | 'dragging' | 'settling'>('idle');
  const pendingReset = useRef<number | null>(null);

  const { restOffset } = headerClearance(
    homeContentTop(insets.top, headerBlock),
  );

  const resetToTop = (index: number) => {
    if (scrollState.current === 'idle') {
      listRefs.current[index]?.scrollToOffset({
        offset: restOffset,
        animated: false,
      });
    } else {
      // Mid-settle: wait for idle, then reset the landed page —
      // never yank the page under a settling finger.
      pendingReset.current = index;
    }
  };

  // Tap stays the primary switcher: drive the pager; its pageSelected
  // echo lands the state and the reset — one path for taps and swipes.
  // Android's tabs animate the pager there — the platform's tabs-and-
  // pages idiom, the indicator riding the scroll; iOS's segmented
  // control jumps.
  const switchSort = (index: number) => {
    if (Platform.OS === 'android') {
      pagerRef.current?.setPage(index);
      return;
    }
    pagerRef.current?.setPageWithoutAnimation(index);
  };

  const handlePageSelected = (event: PagerViewOnPageSelectedEvent) => {
    const index = event.nativeEvent.position;
    setSortIndex(index);
    setScrolled(false);
    resetToTop(index);
  };

  const handleScrollStateChanged = (
    event: PageScrollStateChangedNativeEvent,
  ) => {
    scrollState.current = event.nativeEvent.pageScrollState;
    if (scrollState.current === 'idle' && pendingReset.current !== null) {
      const index = pendingReset.current;
      pendingReset.current = null;
      listRefs.current[index]?.scrollToOffset({
        offset: restOffset,
        animated: false,
      });
    }
  };

  if (phase.status === 'loading') {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (phase.status === 'error') {
    return (
      <ScrollView
        style={[styles.container, { backgroundColor: theme.canvas }]}
        contentContainerStyle={[styles.center, styles.gap]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} />
        }
      >
        <Text style={styles.message}>
          Impossible de charger l'édition.{'\n'}Tirez pour réessayer.
        </Text>
      </ScrollView>
    );
  }

  const { edition, outlets, builtAt } = phase.snapshot;
  const lists = sortLists(edition);
  // The home — extracted so the drawer wraps it whole, chrome
  // included: the pills ride the page as it slides aside (issue #198).
  const home = (
    <View style={styles.container}>
      <PagerView
        ref={pagerRef}
        style={styles.pager}
        initialPage={DEFAULT_SORT_INDEX}
        onPageSelected={handlePageSelected}
        onPageScrollStateChanged={handleScrollStateChanged}
        // The live page position — Android's tab indicator follows it.
        onPageScroll={(event) => {
          pagePosition.value =
            event.nativeEvent.position + event.nativeEvent.offset;
        }}
      >
        {SORTS.map((sort, index) => {
          const all = lists[sort.key];
          const shown = visibleCount(all.length, batches[sort.key]);
          const hasHero = all.length > 0 && hasHeroImage(all[0], outletsById);
          const contentTop = homeContentTop(insets.top, headerBlock);
          const clearance = headerClearance(contentTop);
          return (
            <AnimatedFlatList
              key={sort.key}
              ref={(ref) => {
                listRefs.current[index] = ref;
              }}
              testID={`stories-${sort.key}`}
              data={all.slice(0, shown)}
              keyExtractor={(story: Story) => story.id}
              refreshing={refreshing}
              onRefresh={refresh}
              // Only the landed page collapses the bar and shows its
              // hairline; a neighbour settling off-screen never does.
              onScroll={(event) => {
                if (index === sortIndex) {
                  setScrolled(event.nativeEvent.contentOffset.y > restOffset);
                }
              }}
              scrollEventThrottle={16}
              // Infinite scroll (issue #211): the next batch lands
              // half a screen before the end.
              onEndReachedThreshold={0.5}
              onEndReached={() => {
                if (shown < all.length) {
                  setBatches((current) => ({
                    ...current,
                    [sort.key]: current[sort.key] + 1,
                  }));
                }
              }}
              // Android's spinner starts at the screen top, behind the
              // fixed header: drop it to where the content starts.
              progressViewOffset={contentTop}
              // iOS draws the scroll indicator from the very top, behind
              // the fixed header: start it where the content starts. iOS
              // already adds the safe-area top to the indicator inset
              // (automaticallyAdjustsScrollIndicatorInsets), so it is
              // left out here.
              scrollIndicatorInsets={{
                top: contentTop - insets.top,
              }}
              {...clearance.scrollProps}
              contentContainerStyle={{
                // The fixed header sits here at rest (amending #196/#197);
                // the content starts right below it and scrolls under the
                // frost — the geometry is unchanged.
                paddingTop: clearance.paddingTop,
                // The last row must clear the floating switcher (issue
                // #197) — iOS's; Android's sorts are tabs up top.
                paddingBottom: homeContentBottom(insets.bottom),
              }}
              renderItem={({ item, index: position }) =>
                hasHero && position === 0 ? (
                  <StoryHero
                    story={item}
                    outletsById={outletsById}
                    totalOutlets={outlets.length}
                    onPress={openStory}
                    trending={trendingIds.has(item.id)}
                  />
                ) : (
                  <StoryCard
                    story={item}
                    outletsById={outletsById}
                    totalOutlets={outlets.length}
                    onPress={openStory}
                    trending={trendingIds.has(item.id)}
                  />
                )
              }
              // The badges are not in `data`: tell the list to re-render
              // its rows when they change.
              extraData={trendingIds}
            />
          );
        })}
      </PagerView>
      {/* The fixed header (amending #196/#197): title, stamp and pills
          pinned over the frost that melts below the title block — the
          lists scroll under it, and its text stays legible over theirs. */}
      <HomeHeader
        stamp={latestPointStamp(builtAt)}
        onOpenMenu={() => setMenuOpen(true)}
        blockHeight={headerBlock}
        onBlockHeight={setHeaderBlock}
        scrolled={scrolled}
        sort={{
          index: sortIndex,
          position: pagePosition,
          onSelect: switchSort,
        }}
      />
      {/* The sort switcher, pinned above the bottom safe area, floating
          over the list with no background of its own (issue #197) —
          iOS's: Android's sorts are the header's tabs. */}
      {Platform.OS !== 'android' && (
        <View
          pointerEvents="box-none"
          style={[
            styles.switcher,
            { bottom: insets.bottom + SWITCHER_BOTTOM_OFFSET },
          ]}
        >
          <SortSwitcher index={sortIndex} onSwitch={switchSort} />
        </View>
      )}
    </View>
  );
  const android = Platform.OS === 'android';
  return (
    <Drawer
      open={menuOpen}
      onOpen={() => setMenuOpen(true)}
      onClose={() => setMenuOpen(false)}
      // iOS, the ChatGPT feel (issue #198): the tile always sits behind
      // the page on the same canvas — the page slides aside to reveal
      // it, washing lighter over it so the tile reads darker behind.
      // The scrim stays tappable but invisible — in this back-type
      // drawer it renders OVER the page card, so a real dim reads as a
      // shadow laid on the card. The separation is the wash plus the
      // cast shadow.
      // Android, Material's modal drawer: the tile slides in over the
      // page, which stays put under the scrim; the tile is the raised
      // surface, rounded on its open edge.
      drawerPosition="right"
      drawerType={android ? 'front' : 'back'}
      overlayStyle={{
        backgroundColor: android ? ANDROID_SCRIM : 'transparent',
      }}
      // iOS: the library paints the drawer container white; the canvas
      // replaces it, or its fractional left edge (22 % of the width)
      // anti-aliases into a light seam down the screen — showing where
      // the open page card's corners curve away from it.
      drawerStyle={
        android
          ? {
              width: '78%',
              backgroundColor: theme.surface,
              borderTopLeftRadius: ANDROID_DRAWER_RADIUS,
              borderBottomLeftRadius: ANDROID_DRAWER_RADIUS,
              overflow: 'hidden',
            }
          : { width: '78%', backgroundColor: theme.canvas }
      }
      // Edge-open only: a swipe from the right edge opens the tile;
      // once open, the pan owns the whole width (swipe-to-close) and
      // the pager is unreachable beneath the scrim.
      swipeEdgeWidth={40}
      // Android: the edge swipe is the system back gesture, so the
      // closed home claims no swipe — the burger alone opens the tile;
      // open, the pan still swipes it closed.
      swipeEnabled={!android || menuOpen}
      renderDrawerContent={() => (
        <BurgerTile onClose={() => setMenuOpen(false)} />
      )}
    >
      {android ? (
        home
      ) : (
        <PageCard background={theme.canvas} wash={theme.surface}>
          {home}
        </PageCard>
      )}
    </Drawer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    borderRadius: PAGE_CARD_RADIUS,
  },
  // The card treatment of the sliding page (issue #198): the shadow
  // lives on the outer, unmasked surface (iOS clips a masked view's
  // shadow) and the mask clips the content on the inner one; both
  // carry the same static radius — see the note in PageCard.
  pageCardShadow: {
    // Static radius: the shadow path reads it from the committed style
    // — an animated radius never commits (see the note in PageCard).
    // The iOS shadow* props carry the animated lift; Android's
    // elevation joins separately, gated on the drawer's open state.
    borderRadius: PAGE_CARD_RADIUS,
    shadowColor: '#000',
    shadowOffset: { width: 3, height: 0 },
    shadowRadius: 32,
  },
  pageCardMask: {
    overflow: 'hidden',
  },
  pageCardWash: {
    ...StyleSheet.absoluteFill,
  },
  pager: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  gap: {
    gap: 12,
  },
  switcher: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  message: {
    fontSize: 16,
    textAlign: 'center',
    color: '#555',
  },
});
