/**
 * The story page's coverage chronology (« chronologie de couverture »,
 * issue #224, ADR-0032): the web's ActivityChart ported element for
 * element to react-native-svg. Articles per bin as one stacked chart
 * over the bins the pipeline embeds on the Story (`story.activity`) —
 * rendered, never re-derived. Segments stack bottom→top in coverage
 * order in the three leaning colors; contiguous bars over bin index, not
 * a time axis; a baseline rule; about four Paris-clock ticks underneath.
 * Labels, ticks and stacking come from @prisme/charts, so both platforms
 * draw the same chart and say the same French.
 *
 * Deviation from the web, decided: no per-bin tooltip (the web's hover
 * `<title>`). At 48 pt a single bin is too small to tap; the chart reads
 * as one image whose label carries count, span and peak.
 *
 * Deviation from the web, needed: the web stretches a `0 0 n 100`
 * viewBox and asks for `shapeRendering="crispEdges"`; react-native-svg
 * has no shape-rendering, and fractional bar edges anti-alias into a
 * hairline seam between neighbors. So the chart measures its width and
 * draws in points, every bar and segment edge rounded to a device pixel
 * — neighbors share an edge exactly. Same shape, no seam.
 *
 * The chart counts Articles whatever the Couverture/Exposition mode.
 */

import {
  activityChartLabel,
  activityStack,
  activityTickIndexes,
  binStamp,
} from '@prisme/charts';
import type { ActivityBin } from '@prisme/domain';
import { useState } from 'react';
import { PixelRatio, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Rect } from 'react-native-svg';

import { META_MAX_FONT_SCALE } from '@/cards/metrics';
import { useTheme } from '@/theme';

/** h-12. */
const PLOT_HEIGHT = 48;

const snap = (value: number) => PixelRatio.roundToNearestPixel(value);

export function ActivityChart({ bins }: { bins: ActivityBin[] }) {
  const theme = useTheme();
  // The plot's width in points, once laid out: no bar before it.
  const [width, setWidth] = useState(0);
  const max = Math.max(...bins.map((bin) => bin.total));
  const n = bins.length;
  const tickIndexes = activityTickIndexes(n);
  return (
    <View testID="activity-chart" style={styles.figure}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={activityChartLabel(bins)}
        testID="activity-plot"
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={styles.plot}
      >
        {width > 0 && (
          <Svg width={width} height={PLOT_HEIGHT}>
            {/* The baseline: the quiet frame that makes the shape read
                as a chart — the web's 0.5-unit stroke on its 100-unit
                height, half of it below the edge. */}
            <Line
              x1={0}
              y1={PLOT_HEIGHT}
              x2={width}
              y2={PLOT_HEIGHT}
              stroke={theme.lineStrong}
              strokeWidth={0.005 * PLOT_HEIGHT}
            />
            {bins.map((bin, i) => {
              // Contiguous bars: bin i spans [i, i + 1] of n, snapped —
              // its right edge is its neighbor's left edge.
              const left = snap((i / n) * width);
              const right = snap(((i + 1) / n) * width);
              return (
                // Segments stack from the baseline up, fixed group order;
                // top and bottom snapped alike, so they meet too.
                <G key={bin.start}>
                  {activityStack(bin, max).map(({ group, y, height }) => {
                    const top = snap((y / 100) * PLOT_HEIGHT);
                    const bottom = snap(((y + height) / 100) * PLOT_HEIGHT);
                    return (
                      <Rect
                        key={group}
                        testID={`activity-bar-${i}-${group}`}
                        x={left}
                        y={top}
                        width={right - left}
                        height={bottom - top}
                        fill={theme[group]}
                      />
                    );
                  })}
                </G>
              );
            })}
          </Svg>
        )}
      </View>
      {/* The ticks: decorative, the image label speaks for the chart. An
          invisible stamp gives the row its line height; each tick sits
          at its bin's left edge, the last one right-aligned to it (the
          web's translateX(-100%)). */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.ticks}
      >
        <Text
          maxFontSizeMultiplier={META_MAX_FONT_SCALE}
          style={[styles.tick, styles.strut]}
        >
          {' '}
        </Text>
        {tickIndexes.map((i) => (
          <Text
            key={i}
            testID="activity-tick"
            numberOfLines={1}
            maxFontSizeMultiplier={META_MAX_FONT_SCALE}
            style={[
              styles.tick,
              styles.placed,
              { color: theme.faint },
              i === n - 1
                ? { right: `${100 / n}%` }
                : { left: `${(i / n) * 100}%` },
            ]}
          >
            {binStamp(bins[i]!)}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // mt-3 under the heading's own mb-6.
  figure: { marginTop: 12 },
  plot: { height: PLOT_HEIGHT },
  // mt-1, 11 pt faint.
  ticks: { marginTop: 4 },
  tick: { fontSize: 11, lineHeight: 16 },
  strut: { opacity: 0 },
  placed: { position: 'absolute', top: 0 },
});
