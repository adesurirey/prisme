/**
 * The coverage bar (issue #211, ported from the web's CoverageMeta):
 * one tri-color bar, segment widths from the app's reading — Couverture
 * counts or Exposition shares (coverage-reading.ts). Shared: 48 pt on
 * the list cards, full width on the hero (#212) when `width` is left
 * out.
 *
 * The mode flip animates each segment's flex-grow 300 ms ease-out on
 * the UI thread — the web's `flex-grow` transition. ReduceMotion.System
 * makes it instant when the reader asked the OS for less motion.
 */

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

import type { CoverageReading } from './coverage-reading';

/** The web's transition: 300 ms, CSS `ease-out`. */
const FLIP = {
  duration: 300,
  easing: Easing.bezier(0, 0, 0.58, 1),
  reduceMotion: ReduceMotion.System,
};

export function CoverageBar({
  segments,
  width,
}: {
  segments: CoverageReading['segments'];
  /** Fixed width in pt; omitted, the bar fills its row. */
  width?: number;
}) {
  const theme = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.bar,
        { backgroundColor: theme.line },
        width != null ? { width } : styles.fill,
      ]}
    >
      {segments.map(({ group, weight }) => (
        <Segment key={group} weight={weight} color={theme[group]} />
      ))}
    </View>
  );
}

function Segment({ weight, color }: { weight: number; color: string }) {
  const grow = useSharedValue(weight);
  useEffect(() => {
    grow.value = withTiming(weight, FLIP);
  }, [weight, grow]);
  const animated = useAnimatedStyle(() => ({ flexGrow: grow.value }));
  return (
    <Animated.View
      style={[styles.segment, { backgroundColor: color }, animated]}
    />
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    height: 6,
    gap: 1,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    alignSelf: 'stretch',
  },
  segment: {
    flexBasis: 0,
    height: '100%',
  },
});
