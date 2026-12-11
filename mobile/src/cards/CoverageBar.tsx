/**
 * The coverage bar (issue #211, ported from the web's CoverageMeta):
 * one tri-color bar, segment widths from the app's reading — Couverture
 * counts or Exposition shares (@prisme/domain's coverageReading). Shared: a 6 pt
 * bar of 48 pt on the list cards; on the hero (#212) full width when
 * `width` is left out and, `labeled`, 24 pt tall with each segment
 * carrying its own legend (« Gauche 67 % »): the full leaning name
 * once the segment is 100 pt wide, the initial under (the web's
 * container query) — the hero is where the leanings are learnt.
 *
 * The mode flip animates each segment's flex-grow 300 ms ease-out on
 * the UI thread — the web's `flex-grow` transition. ReduceMotion.System
 * makes it instant when the reader asked the OS for less motion.
 */

import {
  type CoverageGroup,
  type CoverageSegment,
  LEANING_LABELS,
} from '@prisme/domain';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { META_MAX_FONT_SCALE } from './metrics';

/** The web's transition: 300 ms, CSS `ease-out`. */
const FLIP = {
  duration: 300,
  easing: Easing.bezier(0, 0, 0.58, 1),
  reduceMotion: ReduceMotion.System,
};

/** The segment width from which the full leaning name fits (the web's
 *  `@min-[100px]` container query). */
const FULL_LABEL_MIN_WIDTH = 100;

export function CoverageBar({
  segments,
  width,
  labeled = false,
}: {
  segments: CoverageSegment[];
  /** Fixed width in pt; omitted, the bar fills its row. */
  width?: number;
  /** The hero's tall bar, each segment carrying its legend. */
  labeled?: boolean;
}) {
  const theme = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.bar,
        labeled && styles.labeledBar,
        { backgroundColor: theme.line },
        width != null ? { width } : styles.fill,
      ]}
    >
      {segments.map(({ group, weight, percent }) => (
        <Segment
          key={group}
          group={group}
          weight={weight}
          percent={percent}
          color={theme[group]}
          labeled={labeled}
        />
      ))}
    </View>
  );
}

function Segment({
  group,
  weight,
  percent,
  color,
  labeled,
}: {
  group: CoverageGroup;
  weight: number;
  /** The segment's legend, « 67 % ». */
  percent: number;
  color: string;
  labeled: boolean;
}) {
  const theme = useTheme();
  const grow = useSharedValue(weight);
  useEffect(() => {
    grow.value = withTiming(weight, FLIP);
  }, [weight, grow]);
  const animated = useAnimatedStyle(() => ({ flexGrow: grow.value }));
  // The initial until measured, as the web's default: it only ever
  // upgrades to the full name once the segment is seen wide enough. The
  // flip animates the width — only the crossing re-renders.
  const [wide, setWide] = useState(false);
  return (
    <Animated.View
      testID={`coverage-segment-${group}`}
      onLayout={
        labeled
          ? (event) =>
              setWide(event.nativeEvent.layout.width >= FULL_LABEL_MIN_WIDTH)
          : undefined
      }
      style={[styles.segment, { backgroundColor: color }, animated]}
    >
      {labeled && (
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={META_MAX_FONT_SCALE}
          style={[styles.legend, { color: theme.onLeaning }]}
        >
          {`${wide ? LEANING_LABELS[group] : LEANING_LABELS[group].charAt(0)}\u00A0${percent}\u202F%`}
        </Text>
      )}
    </Animated.View>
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
  // h-6 on the hero.
  labeledBar: {
    height: 20,
  },
  fill: {
    alignSelf: 'stretch',
  },
  segment: {
    flexBasis: 0,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  // text-[12px] font-semibold: never wraps, clipped by the segment.
  legend: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
});
