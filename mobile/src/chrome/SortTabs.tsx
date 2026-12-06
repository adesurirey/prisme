/**
 * Android's sort tabs (Material primary tabs) under the home title: the
 * sorts are pages of one pager, and swipeable pages under a row of tabs
 * is the platform's own pattern — iOS keeps its floating segmented
 * control (SortSwitcher). Three fixed tabs sharing the width, each
 * label in ink when active and muted when not, Material's tab
 * label under the bolder title, a ripple per tab, and the active
 * indicator — a 3dp ink bar running past each side of its label, never
 * to the screen's edges — sliding with the pager's scroll position,
 * finger and all. The bar's
 * hairline (TopBar) runs right under the row.
 *
 * The labels come straight from SORTS (issue #195); taps report the
 * tab's index and the Home owns the sort state and drives the pager.
 */

import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Reanimated, {
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';

import { SORTS } from '@/sorts';
import { useRipple, useTheme } from '@/theme';

import { CHROME_MAX_FONT_SCALE, SORT_TABS_HEIGHT } from './metrics';

/** Material's active indicator for primary tabs. */
const INDICATOR_HEIGHT = 3;

/** How far the indicator runs past each side of its label. */
export const INDICATOR_OVERHANG = 16;

type Span = { x: number; width: number };

export function SortTabs({
  index,
  position,
  onSelect,
}: {
  /** The landed sort. */
  index: number;
  /** The pager's live position — page plus the swipe's offset. */
  position: SharedValue<number>;
  onSelect: (index: number) => void;
}) {
  const theme = useTheme();
  const ripple = useRipple();
  // Each tab's box and its label's width, measured: the indicator sits
  // under the label, centered in the tab.
  const [tabs, setTabs] = useState<Array<Span | null>>(SORTS.map(() => null));
  const [labels, setLabels] = useState<Array<number | null>>(
    SORTS.map(() => null),
  );
  const spans = tabs.map((tab, i) => {
    const label = labels[i];
    if (tab == null || label == null) return null;
    const width = label + 2 * INDICATOR_OVERHANG;
    return { x: tab.x + (tab.width - width) / 2, width };
  });
  const measured = spans.every((span) => span != null);
  const xs = spans.map((span) => span?.x ?? 0);
  const widths = spans.map((span) => span?.width ?? 0);
  const pages = SORTS.map((_, i) => i);

  const indicator = useAnimatedStyle(() => ({
    opacity: measured ? 1 : 0,
    width: interpolate(position.value, pages, widths, Extrapolation.CLAMP),
    transform: [
      {
        translateX: interpolate(position.value, pages, xs, Extrapolation.CLAMP),
      },
    ],
  }));

  return (
    <View testID="sort-tabs" accessibilityRole="tablist" style={styles.row}>
      {SORTS.map((sort, tab) => (
        <Pressable
          key={sort.key}
          testID={`sort-tab-${tab}`}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === index }}
          onPress={() => onSelect(tab)}
          android_ripple={ripple}
          onLayout={(event) => {
            const { x, width } = event.nativeEvent.layout;
            setTabs((current) =>
              current.map((span, i) => (i === tab ? { x, width } : span)),
            );
          }}
          style={styles.tab}
        >
          <Text
            // The row's height is fixed: the label grows with the system
            // text size up to the cap, then stops (issue #203).
            maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
            onLayout={(event) => {
              const { width } = event.nativeEvent.layout;
              setLabels((current) =>
                current.map((label, i) => (i === tab ? width : label)),
              );
            }}
            style={[
              styles.label,
              { color: tab === index ? theme.ink : theme.muted },
            ]}
          >
            {sort.label}
          </Text>
        </Pressable>
      ))}
      <Reanimated.View
        testID="sort-tabs-indicator"
        pointerEvents="none"
        style={[styles.indicator, { backgroundColor: theme.ink }, indicator]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: SORT_TABS_HEIGHT,
    flexDirection: 'row',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    // Material's tab label, a step up in size and weight for legibility
    // (the row's 48dp height is fixed, so the header doesn't grow). One
    // weight for every tab: the indicator's measured width never jumps
    // on a switch.
    fontSize: 16,
    fontWeight: '600',
  },
  indicator: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    height: INDICATOR_HEIGHT,
    borderTopLeftRadius: INDICATOR_HEIGHT,
    borderTopRightRadius: INDICATOR_HEIGHT,
  },
});
