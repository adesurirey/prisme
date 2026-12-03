/**
 * The « Faits nouveaux » badge (issue #210, ADR-0045, ported from the
 * web's trending.ts): the Story's résumé was rewritten since the reader
 * opened it. A leading dot in the `trending` token (sarcelle, ADR-0014)
 * and the label, capped at 1.3× Dynamic Type like the meta line.
 *
 * Two looks, one content: bare text above a list card's title, and a
 * pill over the hero's photo — there a denser translucent fill carries
 * it, the photo-credit pill's own (ImageCredit), since bare text would
 * not read on an image.
 *
 * The web's hover tooltip never shows on touch: its sentence is the
 * card's `accessibilityHint` (`TRENDING_HINT`), and the label starts
 * with « Faits nouveaux, » (`trendingLabel`).
 */

import { StyleSheet, Text, useColorScheme, View } from 'react-native';

import { useTheme } from '@/theme';

import { META_MAX_FONT_SCALE } from './metrics';

export const TRENDING_LABEL = 'Faits nouveaux';

/** What the badge means — the web tooltip's copy. */
export const TRENDING_HINT = 'Résumé mis à jour depuis votre lecture';

/** A trending card's spoken label: the badge first, then the usual. */
export function trendingLabel(label: string): string {
  return `${TRENDING_LABEL}, ${label}`;
}

export function TrendingBadge({ onImage = false }: { onImage?: boolean }) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  return (
    <View
      style={[
        styles.row,
        onImage && [
          styles.pill,
          {
            backgroundColor: dark
              ? 'rgba(0, 0, 0, 0.5)'
              : 'rgba(255, 255, 255, 0.75)',
          },
        ],
      ]}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={[styles.dot, { backgroundColor: theme.trending }]}
      />
      <Text
        maxFontSizeMultiplier={META_MAX_FONT_SCALE}
        style={[styles.label, { color: theme.trending }]}
      >
        {TRENDING_LABEL}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // gap-1.5, as the web badge.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  // size-1.5.
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  // text-[13px] font-medium.
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
});
