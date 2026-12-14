/**
 * The photo credit (issue #211, a recorded deviation from the web's
 * <details> badge): an ⓘ in the image's top-right corner; a tap unfolds
 * it into the « <credit>, via <Outlet> » pill in place of the icon, a second
 * tap or a scroll of the list (credit-dismissal.ts) folds it back. The
 * credit is the image rule's Photo credit line (displayableImage in
 * @prisme/domain): « <credit>, via <Outlet> ».
 *
 * The hit area is 44 pt (Apple HIG) and sits inside the image's own
 * bounds — Android doesn't deliver touches outside a parent — with
 * the visible pill pinned in its corner. Nested in the card's
 * pressable, the credit is the deeper responder: toggling it never
 * opens the Story. For the story page's hero only: the lists — cards
 * and hero — carry no credit (a 20 pt pill on a thumbnail earns little,
 * and a blur per list card was never measured on a device's GPU). Not
 * rendered anywhere until that hero lands (#182).
 *
 * The web frosts the pill with a backdrop blur; so does this one
 * (FrostedPill — a real blur on iOS, the translucent fill on Android).
 */

import { useContext, useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/theme';

import { CreditDismissalContext } from './credit-dismissal';
import { FrostedPill } from './FrostedPill';
import { META_MAX_FONT_SCALE } from './metrics';

/** The HIG's minimum touch target. */
const HIT_SIZE = 44;

export function ImageCredit({
  credit,
}: {
  /** The Photo credit line, e.g. « Le Figaro ». */
  credit: string;
}) {
  const theme = useTheme();
  const dark = useColorScheme() === 'dark';
  const [open, setOpen] = useState(false);
  const dismissal = useContext(CreditDismissalContext);

  // Listen only while open: a scroll folds what is unfolded, and the
  // closed credits of a long list stay off the emitter.
  useEffect(() => {
    if (!open || dismissal == null) return;
    return dismissal.subscribe(() => setOpen(false));
  }, [open, dismissal]);

  const ink = dark ? '#ffffff' : theme.ink;
  return (
    <Pressable
      testID="image-credit"
      accessibilityRole="button"
      accessibilityLabel={creditLabel(credit)}
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen((current) => !current)}
      style={[styles.hit, { padding: SIZE.inset }]}
    >
      <FrostedPill style={styles.pill}>
        <View style={[styles.icon, { width: SIZE.pill, height: SIZE.pill }]}>
          <Svg
            width={SIZE.glyph}
            height={SIZE.glyph}
            viewBox="0 0 24 24"
            fill="none"
            stroke={ink}
            strokeWidth={1.8}
            strokeLinecap="round"
          >
            <Circle cx={12} cy={12} r={9} />
            <Path d="M12 11v5" />
            <Path d="M12 7.5h.01" />
          </Svg>
        </View>
        {open && (
          <Text
            maxFontSizeMultiplier={META_MAX_FONT_SCALE}
            style={{
              color: ink,
              fontSize: SIZE.text,
              paddingRight: SIZE.textPad,
            }}
          >
            {credit}
          </Text>
        )}
      </FrostedPill>
    </Pressable>
  );
}

/** The spoken name: « Crédit photo : Le Figaro » for the credit line
 *  « Le Figaro » — the line shows no label, the screen reader needs one. */
function creditLabel(credit: string): string {
  return `Crédit photo : ${credit}`;
}

// The web's hero size: a 24 pt pill.
const SIZE = { pill: 24, glyph: 15, text: 13, textPad: 12, inset: 8 };

const styles = StyleSheet.create({
  hit: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: HIT_SIZE,
    minHeight: HIT_SIZE,
    alignItems: 'flex-end',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
  },
  icon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
