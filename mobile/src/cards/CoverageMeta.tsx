/**
 * Coverage as a meta line (issue #211, ported from the web's
 * CoverageMeta, its mobile tier): the micro-bar, the dominant group's
 * rate with its initial — « 39 % C » — and the counted Outlets. The
 * initial stays: spelled out, the line measured 215 pt for 209 pt
 * available on a 393 pt screen. The rate and the dominant group follow
 * the app's mode and swap instantly; only the bar animates.
 *
 * Hierarchy as on the web: the rate in ink, the count in muted. The
 * line wraps when Dynamic Type grows it — never truncates — and stops
 * growing at 1.3×. The card's own accessibility label speaks the
 * coverage, replacing this line's text.
 */

import type { CoverageGroup } from '@prisme/domain';
import { StyleSheet, Text, View } from 'react-native';

import { useMode } from '@/mode/mode';
import { useTheme } from '@/theme';

import { CoverageBar } from './CoverageBar';
import { coverageReading } from './coverage-reading';
import { META_MAX_FONT_SCALE } from './metrics';

/** The card's micro-bar, as on the web. */
const BAR_WIDTH = 48;

/** « 0 média », « 1 média », « 7 médias ». */
export function mediaCount(count: number): string {
  return `${count} média${count > 1 ? 's' : ''}`;
}

export function CoverageMeta({
  counts,
  shares,
  reporting,
}: {
  counts: Record<CoverageGroup, number>;
  shares: Record<CoverageGroup, number>;
  /** Distinct Outlets on the Story, editorials included. */
  reporting: number;
}) {
  const theme = useTheme();
  const { mode } = useMode();
  const reading = coverageReading(counts, shares, mode);
  return (
    <View style={styles.line}>
      {reading.covered ? (
        <>
          <CoverageBar segments={reading.segments} width={BAR_WIDTH} />
          <Text
            maxFontSizeMultiplier={META_MAX_FONT_SCALE}
            style={[styles.text, { color: theme.ink }]}
          >
            {`${reading.rate}\u202F% ${reading.dominant[0].toUpperCase()}`}
          </Text>
          <Text
            maxFontSizeMultiplier={META_MAX_FONT_SCALE}
            style={[styles.text, { color: theme.muted }]}
          >
            {mediaCount(reporting)}
          </Text>
        </>
      ) : (
        <Text
          maxFontSizeMultiplier={META_MAX_FONT_SCALE}
          style={[styles.text, { color: theme.muted }]}
        >
          {mediaCount(0)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // The web's gap-x-[1em] at 13 px, gap-y-0.5.
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 13,
    rowGap: 2,
  },
  text: {
    fontSize: 13,
    lineHeight: 18,
  },
});
