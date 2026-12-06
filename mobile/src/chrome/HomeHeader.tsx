/**
 * The home chrome (issue #196, amended): the « À la une » title and the
 * « Dernier point » stamp are fixed chrome now — pinned to the top of
 * the screen instead of scrolling away with the list — over a frost
 * that continues the status bar's material and melts out below the
 * title block. The blur is what keeps the header text legible: the
 * rows scroll under it and smear into the material instead of printing
 * through the letters. The melt is a gradient mask over the frost
 * (MaskedView + LinearGradient) — BlurView alone draws a hard bottom
 * edge, a scroll edge must fade. The pills — mode, then the burger —
 * stay pinned top-right, centered on the title line exactly where the
 * original overlay put them; the burger opens the drawer tile (issue
 * #198).
 *
 * Android swaps the frost for Material's top app bar (TopBar): solid,
 * straight-edged, a hairline on its edge once the list has scrolled —
 * and the burger
 * is a bare icon button (IconButton), the bar being the chrome. Once
 * scrolled, the bar also collapses to its title line: the stamp fades
 * out and the bar shrinks under the title (Material's subtitle
 * collapse), giving the list back the room and the title its breath.
 * Android's sorts live in the bar too: Material tabs under the title
 * (SortTabs), sliding up under the title line on the collapse.
 */

import MaskedViewPkg from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentType, ReactElement } from 'react';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View, type ViewProps } from 'react-native';
import Reanimated, {
  type SharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { Frosted } from './Frosted';
import { IconButton } from './IconButton';
import { ModeButton } from './ModeButton';
import {
  collapsedHomeBarBottom,
  GUTTER,
  HEADER_BUTTON_GAP,
  HEADER_EDGE,
  HEADER_ROW_HEIGHT,
  HEADER_TOP_PADDING,
  HOME_FROST_FADE,
  homeBarBottom,
  PILL_SIZE,
  pillsRowTop,
  STAMP_GAP,
  STAMP_LINE_HEIGHT,
  TITLE_BLOCK_BOTTOM_PADDING,
  TITLE_BLOCK_HEIGHT,
  TITLE_LINE_HEIGHT,
  TITLE_MAX_FONT_SCALE,
} from './metrics';
import { SortTabs } from './SortTabs';
import { TopBar } from './TopBar';

/** The stamp's fade on Android's collapse — quicker than the bar's
 *  200ms shrink, so the bar never runs over a visible stamp. */
const STAMP_FADE = 120;

/** The tabs' slide up under the title on the collapse — the bar's own
 *  200ms shrink. */
const TABS_SHIFT = 200;

// The lib declares its class through a NativeMethods mixin that TS 6's
// JSX element typing rejects (same cast as the segmented control);
// the runtime value is the real native-wrapped component.
const MaskedView = MaskedViewPkg as ComponentType<
  ViewProps & { maskElement: ReactElement }
>;

function BurgerIcon() {
  const theme = useTheme();
  // Two bars — the Gemini-style menu mark, quieter than the classic three.
  return (
    <View style={styles.burgerIcon}>
      <View style={[styles.burgerBar, { backgroundColor: theme.ink }]} />
      <View style={[styles.burgerBar, { backgroundColor: theme.ink }]} />
    </View>
  );
}

export function HomeHeader({
  stamp,
  onOpenMenu,
  blockHeight = TITLE_BLOCK_HEIGHT,
  onBlockHeight,
  scrolled = false,
  sort,
}: {
  /** The « Dernier point » line under the title — the rendered
   *  artifact's build instant, formatted by the caller. */
  stamp?: string;
  onOpenMenu?: () => void;
  /** The title block's measured height (issue #203), owned by the
   *  screen: at large system text sizes it outgrows the default, and
   *  the screen's list clears the header by what is measured. */
  blockHeight?: number;
  /** Reports the block's measured height back to the screen. */
  onBlockHeight?: (height: number) => void;
  /** The list beneath has left its top — Android's bar collapses to
   *  the title line and shows its hairline. */
  scrolled?: boolean;
  /** Android's sort tabs under the title (iOS floats its switcher
   *  instead): the landed sort, the pager's live position, the tap. */
  sort?: {
    index: number;
    position: SharedValue<number>;
    onSelect: (index: number) => void;
  };
}) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  // Measured, never assumed: the title line the pills center on grows
  // with the system text size (the block's height is the screen's).
  const [titleLine, setTitleLine] = useState(TITLE_LINE_HEIGHT);

  // The frost column: screen-top (it continues the status bar's
  // material) through the title block, plus the melt ramp below it.
  const blockEnd = insets.top + HEADER_TOP_PADDING + blockHeight;
  const frostHeight = blockEnd + HOME_FROST_FADE;

  // Android's collapse: the stamp leaves ahead of the shrinking bar,
  // which would otherwise pass over it.
  const collapsed = Platform.OS === 'android' && scrolled;
  const stampFade = useAnimatedStyle(() => ({
    opacity: withTiming(collapsed ? 0 : 1, { duration: STAMP_FADE }),
  }));
  // The tabs follow the collapse up by the stamp's room, to sit right
  // under the title line.
  const tabsShift = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: withTiming(collapsed ? titleLine - blockHeight : 0, {
          duration: TABS_SHIFT,
        }),
      },
    ],
  }));

  return (
    <View pointerEvents="box-none" style={styles.overlay}>
      {Platform.OS === 'android' ? (
        // The bar ends under the sort tabs. Scrolled, it collapses to
        // the title line and the tabs, the stamp gone, and its hairline
        // shows.
        <TopBar
          height={
            collapsed
              ? collapsedHomeBarBottom(insets.top, titleLine)
              : homeBarBottom(insets.top, blockHeight)
          }
          scrolled={scrolled}
        />
      ) : (
        // The status-bar frost continued down past the title, melting
        // out over the ramp. The gradient mask holds the material fully
        // opaque through the title block and fades it to nothing; the
        // whole layer is pointer-none — the list beneath stays live.
        <MaskedView
          pointerEvents="none"
          style={[styles.frost, { height: frostHeight }]}
          maskElement={
            <LinearGradient
              colors={['black', 'black', 'transparent']}
              locations={[0, blockEnd / frostHeight, 1]}
              style={StyleSheet.absoluteFill}
            />
          }
        >
          <Frosted />
        </MaskedView>
      )}

      {/* The title block, fixed — the same spot it occupied at rest
          when it was list content (issue #196); only the scroll-away
          is gone. Pointer-none: rows under it stay tappable. */}
      <View
        pointerEvents="none"
        style={{ paddingTop: insets.top + HEADER_TOP_PADDING }}
      >
        <View
          testID="title-block"
          style={styles.titleBlock}
          onLayout={(event) => onBlockHeight?.(event.nativeEvent.layout.height)}
        >
          <Text
            maxFontSizeMultiplier={TITLE_MAX_FONT_SCALE}
            onLayout={(event) => setTitleLine(event.nativeEvent.layout.height)}
            style={[
              styles.title,
              Platform.OS === 'android' && styles.titleAndroid,
              { color: theme.ink },
            ]}
          >
            À la une
          </Text>
          {stamp != null && (
            // Collapsed, the stamp is gone for TalkBack too.
            <Reanimated.View
              testID="stamp"
              style={stampFade}
              importantForAccessibility={
                collapsed ? 'no-hide-descendants' : 'auto'
              }
            >
              <Text
                style={[
                  styles.stamp,
                  Platform.OS === 'android'
                    ? // A timestamp, like the cards' age (« 18h »):
                      // faint and regular, a caption under the title.
                      [styles.stampQuiet, { color: theme.faint }]
                    : { color: theme.ink },
                ]}
              >
                {stamp}
              </Text>
            </Reanimated.View>
          )}
        </View>
      </View>

      {/* Android's sort tabs, in flow under the title block — inside
          the overlay's bounds, so every tab takes touches (#203). */}
      {Platform.OS === 'android' && sort != null && (
        <Reanimated.View style={tabsShift}>
          <SortTabs
            index={sort.index}
            position={sort.position}
            onSelect={sort.onSelect}
          />
        </Reanimated.View>
      )}

      {/* Same row as the title block, right-aligned — the pills center
          on the title exactly where the old bar put them. */}
      <View
        testID="pills-row"
        pointerEvents="box-none"
        style={[styles.pillsRow, { top: pillsRowTop(insets.top, titleLine) }]}
      >
        <View testID="pills" style={styles.pills}>
          {/* Same height as the burger — the Photos pair. */}
          <ModeButton style={styles.pill} />
          <IconButton
            accessibilityLabel="Menu"
            testID="burger-button"
            disabled={!onOpenMenu}
            onPress={() => onOpenMenu?.()}
          >
            <BurgerIcon />
          </IconButton>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  frost: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  titleBlock: {
    // A floor, not a height: the block grows with the system text size
    // and reports what it measured (issue #203).
    minHeight: TITLE_BLOCK_HEIGHT,
    paddingHorizontal: GUTTER,
    paddingBottom: TITLE_BLOCK_BOTTOM_PADDING,
  },
  title: {
    fontSize: 26,
    lineHeight: TITLE_LINE_HEIGHT,
    fontWeight: '700',
  },
  // Android: a step down — still the anchor, but the bar's other text
  // (reading, tabs) sits closer to it. The line height stays, so the
  // buttons keep their centering.
  titleAndroid: {
    fontSize: 24,
  },
  stamp: {
    marginTop: STAMP_GAP,
    fontSize: 14,
    lineHeight: STAMP_LINE_HEIGHT,
    fontWeight: '600',
  },
  stampQuiet: {
    fontSize: 13,
    fontWeight: '400',
  },
  pillsRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'flex-end',
  },
  pills: {
    flexDirection: 'row',
    alignItems: 'center',
    // As tall as the pills, so every point of them takes touches on
    // Android (issue #203); the row's top (pillsRowTop) centers it on
    // the title line only, not the whole title+stamp block — the Photos
    // pair rides at the title's cap level, not below it.
    height: HEADER_ROW_HEIGHT,
    paddingRight: HEADER_EDGE,
    gap: HEADER_BUTTON_GAP,
  },
  pill: {
    height: PILL_SIZE,
  },
  burgerIcon: {
    gap: 6,
  },
  burgerBar: {
    width: 20,
    height: 2,
    borderRadius: 999,
  },
});
