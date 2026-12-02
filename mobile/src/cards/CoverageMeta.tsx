/**
 * Coverage as a meta line (issue #211, ported from the web's
 * CoverageMeta, its mobile tier): the micro-bar, the counted Outlets
 * and the Story's age — « 3 médias  1h ». The dominant group's rate
 * the web prints is dropped on mobile: with its initial it was cryptic,
 * and it took the room the age needs. The bar still follows the app's
 * mode and animates between readings; the card's accessibility label
 * speaks the counts.
 *
 * Hierarchy as on the web: the count in muted, the age in faint. The
 * line wraps when Dynamic Type grows it — never truncates — and stops
 * growing at 1.3×.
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
  age,
}: {
  counts: Record<CoverageGroup, number>;
  shares: Record<CoverageGroup, number>;
  /** Distinct Outlets on the Story, editorials included. */
  reporting: number;
  /** The Story's relative age (« 1h »); empty renders nothing. */
  age?: string;
}) {
  const theme = useTheme();
  const { mode } = useMode();
  const reading = coverageReading(counts, shares, mode);
  const count = (
    <Text
      maxFontSizeMultiplier={META_MAX_FONT_SCALE}
      style={[styles.text, { color: theme.muted }]}
    >
      {mediaCount(reading.covered ? reporting : 0)}
    </Text>
  );
  return (
    <View style={styles.line}>
      {reading.covered && (
        <CoverageBar segments={reading.segments} width={BAR_WIDTH} />
      )}
      {/* The count and the age read as one phrase: a tighter gap than
          the bar's, so the bar's hard edge does not make the line look
          uneven. One unwrapped row, so the pair always wraps as a unit. */}
      <View style={styles.phrase}>
        {count}
        {age != null && age !== '' && (
          <Text
            testID="story-age"
            maxFontSizeMultiplier={META_MAX_FONT_SCALE}
            style={[styles.text, { color: theme.faint }]}
          >
            {age}
          </Text>
        )}
      </View>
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
  // Count then age: tighter than the bar's gap.
  phrase: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 9,
  },
  text: {
    fontSize: 13,
    lineHeight: 18,
  },
});
