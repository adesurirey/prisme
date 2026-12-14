/**
 * The heroes' visible photo credit (issue #242, the web's PhotoCredit):
 * the image rule's Photo credit line (displayableImage in
 * @prisme/domain) in a small frosted pill pinned to the photo's
 * bottom-right corner, the press's own convention. Always visible — no
 * tap reveals it — and it costs the hero no height. The frost is the
 * « Faits nouveaux » badge's (FrostedPill). The line has no « Photo : »
 * label (ADR-0046) — the placement says it — so its spoken name adds
 * « Crédit photo : » (`creditLabel`). A long credit wraps onto a second
 * line, never cut: a cut credit names the wrong author (ADR-0046).
 *
 * Render it inside the photo's box. The home hero shows it as plain text
 * inside its one button. The story page's hero passes `onPress`: the
 * pill becomes a link to the Article the photo comes from, with the
 * credit as its spoken name; padding around the pill (inside the
 * photo's bounds — Android drops touches outside a parent) stretches
 * the touch target toward the HIG's 44 pt.
 */

import {
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';

import { useTheme } from '@/theme';

import { FrostedPill } from './FrostedPill';
import { META_MAX_FONT_SCALE } from './metrics';

/** The credit's spoken name: « Crédit photo : Le Figaro » for the line
 *  « Le Figaro » — the eye reads the corner, the screen reader needs
 *  the words. */
export function creditLabel(credit: string): string {
  return `Crédit photo : ${credit}`;
}

/** The rest of the HIG's 44 pt, above and left of the pill. */
const HIT_SLOP = { top: 12, left: 12 };

export function PhotoCaption({
  credit,
  onPress,
}: {
  /** The Photo credit line, e.g. « KENZO TRIBOUILLARD/AFP, via Le Monde ». */
  credit: string;
  /** Opens the photo's Article; without it, plain text. */
  onPress?: () => void;
}) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const pill = (
    <FrostedPill style={styles.pill}>
      <Text
        testID="photo-caption"
        maxFontSizeMultiplier={META_MAX_FONT_SCALE}
        style={[styles.text, { color: dark ? '#ffffff' : theme.ink }]}
      >
        {credit}
      </Text>
    </FrostedPill>
  );
  return (
    <View pointerEvents="box-none" style={styles.corner}>
      {onPress == null ? (
        pill
      ) : (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={creditLabel(credit)}
          hitSlop={HIT_SLOP}
          onPress={onPress}
          style={styles.link}
        >
          {pill}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // bottom-2 right-2, the web's inset; never wider than the photo.
  corner: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    left: 8,
    alignItems: 'flex-end',
  },
  link: {
    maxWidth: '100%',
  },
  // px-2 py-0.5; rounded-[10px], a pill on one line and a soft box
  // when a long credit wraps.
  pill: {
    maxWidth: '100%',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  // text-[11px] leading-4.
  text: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'right',
  },
});
