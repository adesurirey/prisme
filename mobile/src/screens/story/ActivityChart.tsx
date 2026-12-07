/**
 * The story page's coverage chronology (« chronologie de couverture »,
 * issue #224, ADR-0032): the web's ActivityChart ported element for
 * element to react-native-svg. Articles per bin as one stacked histogram
 * over the bins the pipeline embeds on the Story (`story.activity`) —
 * rendered, never re-derived. Segments stack bottom→top in coverage
 * order in the three leaning colors; contiguous bars over bin index, not
 * a time axis; a baseline rule; about four Paris-clock ticks underneath.
 * Labels come from @prisme/charts, so both platforms say the same French.
 *
 * Deviation from the web, decided: no per-bin tooltip (the web's hover
 * `<title>`). At 48 pt a single bin is too small to tap; the chart reads
 * as one image whose label carries count, span and peak.
 *
 * The chart counts Articles whatever the Couverture/Exposition mode.
 */

import { activityAriaLabel, activitySpanLabel, binStamp } from '@prisme/charts';
import { type ActivityBin, coverageOrder } from '@prisme/domain';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Rect } from 'react-native-svg';

import { META_MAX_FONT_SCALE } from '@/cards/metrics';
import { useTheme } from '@/theme';

export function ActivityChart({ bins }: { bins: ActivityBin[] }) {
  const theme = useTheme();
  const max = Math.max(...bins.map((bin) => bin.total));
  const n = bins.length;
  // ≈4 ticks, always including both ends.
  const tickIndexes =
    n <= 4
      ? bins.map((_, i) => i)
      : [0, Math.round(n / 3), Math.round((2 * n) / 3), n - 1];
  return (
    <View testID="activity-chart" style={styles.figure}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Chronologie des publications : ${activityAriaLabel(bins, activitySpanLabel(bins))}`}
        style={styles.plot}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${n} 100`}
          preserveAspectRatio="none"
        >
          {/* The baseline: the quiet frame that makes the shape read as
              a chart. */}
          <Line
            x1={0}
            y1={100}
            x2={n}
            y2={100}
            stroke={theme.lineStrong}
            strokeWidth={0.5}
          />
          {bins.map((bin, i) => {
            // Segments stack from the baseline up, fixed group order.
            let cumulative = 0;
            return (
              // Width 1 with no gap: contiguous bars, a true histogram.
              <G key={bin.start}>
                {coverageOrder.map((group) => {
                  const count = bin.counts[group];
                  if (count === 0) return null;
                  const height = (count / max) * 100;
                  const y = 100 - cumulative - height;
                  cumulative += height;
                  return (
                    <Rect
                      key={group}
                      testID={`activity-bar-${i}-${group}`}
                      x={i}
                      y={y}
                      width={1}
                      height={height}
                      fill={theme[group]}
                    />
                  );
                })}
              </G>
            );
          })}
        </Svg>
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
              i === n - 1 && n > 1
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
  // h-12.
  plot: { height: 48 },
  // mt-1, 11 pt faint.
  ticks: { marginTop: 4 },
  tick: { fontSize: 11, lineHeight: 16 },
  strut: { opacity: 0 },
  placed: { position: 'absolute', top: 0 },
});
