/**
 * A Blindspot pill (issue #211, ported from the web's BlindspotBadge,
 * ADR-0011): « Angle mort » after a dot in the absent Leaning's color.
 * The web's hover tooltip never shows on touch, so its sentence lives
 * in the card's accessibility label instead (`blindspotHint`), and the
 * pill is not separately tappable. Capped at 1.3× Dynamic Type.
 */

import { type CoverageGroup, LEANING_LABELS } from '@prisme/domain';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';

import { META_MAX_FONT_SCALE } from './metrics';

/** What the Front pages show, never why (docs/brand.md). */
export function blindspotHint(leaning: CoverageGroup): string {
  return `Aucun média ${LEANING_LABELS[leaning].toLowerCase()} ne semble couvrir ce sujet`;
}

export function BlindspotPill({ leaning }: { leaning: CoverageGroup }) {
  const theme = useTheme();
  return (
    <View style={[styles.pill, { borderColor: theme.line }]}>
      <View style={[styles.dot, { backgroundColor: theme[leaning] }]} />
      <Text
        maxFontSizeMultiplier={META_MAX_FONT_SCALE}
        style={[styles.label, { color: theme.muted }]}
      >
        Angle mort
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
  },
});
