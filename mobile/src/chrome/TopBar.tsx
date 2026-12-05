/**
 * Android's top app bar surface (Material 3): a solid canvas bar from
 * the screen top down through the header, with a straight bottom edge
 * — no translucency, no melt. Material has no see-through chrome: the
 * bar is a surface, and the content scrolls under it, out of sight.
 *
 * Once the content beneath has scrolled, a hairline fades in on the
 * bar's bottom edge — the line the content slides under — and fades
 * out again back at the top. The bar itself never changes tone.
 *
 * A height change animates too: the home bar collapses to its title
 * line once scrolled (HomeHeader).
 *
 * iOS never renders it: its header is the frost (HomeHeader) or the
 * bare glass pills (ScreenHeader).
 */

import { StyleSheet } from 'react-native';
import Reanimated, {
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

/** How much of the `lineStrong` token the hairline takes — the one
 *  dial for its weight. The plain `line` vanishes at hairline width;
 *  the full `lineStrong` reads as a rule. */
const HAIRLINE_OPACITY = 0.6;

/** The hairline's fade, in and out — Material's scrolled-state timing. */
const HAIRLINE_FADE = 150;

/** The collapse and expand of the bar's height. */
const HEIGHT_DURATION = 200;

export function TopBar({
  height,
  scrolled,
}: {
  /** From the screen top to the bar's bottom edge. */
  height: number;
  /** The content beneath has left its top. */
  scrolled: boolean;
}) {
  const theme = useTheme();
  const size = useAnimatedStyle(() => ({
    height: withTiming(height, { duration: HEIGHT_DURATION }),
  }));
  const hairline = useAnimatedStyle(() => ({
    opacity: withTiming(scrolled ? HAIRLINE_OPACITY : 0, {
      duration: HAIRLINE_FADE,
    }),
  }));

  return (
    <Reanimated.View
      testID="top-bar"
      pointerEvents="none"
      style={[styles.bar, { backgroundColor: theme.canvas }, size]}
    >
      <Reanimated.View
        testID="top-bar-hairline"
        style={[
          styles.hairline,
          { backgroundColor: theme.lineStrong },
          hairline,
        ]}
      />
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  hairline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
});
