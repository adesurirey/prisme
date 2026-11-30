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
 */

import MaskedViewPkg from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentType, ReactElement } from 'react';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { Frosted } from './Frosted';
import { GlassPill } from './GlassPill';
import { ModeButton } from './ModeButton';
import {
  GUTTER,
  HEADER_TOP_PADDING,
  PILL_GAP,
  PILL_SIZE,
  pillsRowTop,
  STAMP_GAP,
  STAMP_LINE_HEIGHT,
  TITLE_BLOCK_HEIGHT,
  TITLE_LINE_HEIGHT,
  TITLE_MAX_FONT_SCALE,
} from './metrics';

// The lib declares its class through a NativeMethods mixin that TS 6's
// JSX element typing rejects (same cast as the segmented control);
// the runtime value is the real native-wrapped component.
const MaskedView = MaskedViewPkg as ComponentType<
  ViewProps & { maskElement: ReactElement }
>;

// How far the frost keeps melting below the title block — the ramp
// from full material under the text down to none. Android's solid
// canvas needs a softer ramp than the material's 24pt, but it must
// end where the content starts (the 12pt content gap) — any further
// and the fade washes out the first story.
const HOME_FROST_FADE = Platform.OS === 'android' ? 36 : 24;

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

  return (
    <View pointerEvents="box-none" style={styles.overlay}>
      {/* The status-bar frost continued down past the title, melting
          out over the ramp. The gradient mask holds the material fully
          opaque through the title block and fades it to nothing; the
          whole layer is pointer-none — the list beneath stays live. */}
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
            style={[styles.title, { color: theme.ink }]}
          >
            À la une
          </Text>
          {stamp != null && (
            <Text style={[styles.stamp, { color: theme.ink }]}>{stamp}</Text>
          )}
        </View>
      </View>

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
          <GlassPill
            accessibilityLabel="Menu"
            testID="burger-button"
            disabled={!onOpenMenu}
            onPress={() => onOpenMenu?.()}
            style={styles.burger}
          >
            <BurgerIcon />
          </GlassPill>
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
  },
  title: {
    fontSize: 26,
    lineHeight: TITLE_LINE_HEIGHT,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  stamp: {
    marginTop: STAMP_GAP,
    fontSize: 14,
    lineHeight: STAMP_LINE_HEIGHT,
    fontWeight: '600',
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
    height: PILL_SIZE,
    paddingRight: GUTTER,
    gap: PILL_GAP,
  },
  pill: {
    height: PILL_SIZE,
  },
  burger: {
    width: PILL_SIZE,
    height: PILL_SIZE,
    paddingHorizontal: 0,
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
