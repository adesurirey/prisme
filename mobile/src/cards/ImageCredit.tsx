/**
 * The photo credit (issue #211, a recorded deviation from the web's
 * <details> badge): an ⓘ in the image's top-right corner; a tap unfolds
 * it into the « Photo : <Outlet> » pill in place of the icon, a second
 * tap or a scroll of the list (credit-dismissal.ts) folds it back. The
 * credit is the Outlet name — feeds carry no photographer field.
 *
 * The hit area is 44 pt (Apple HIG) and sits inside the image's own
 * bounds — Android doesn't deliver touches outside a parent — with
 * the visible pill pinned in its corner. Nested in the card's
 * pressable, the credit is the deeper responder: toggling it never
 * opens the Story. Shared by the list card and the hero (#212):
 * `compact` is the thumbnail's smaller pill.
 *
 * The web frosts the pill with a backdrop blur; here a denser
 * translucent fill carries it — a blur per list cell costs more than
 * a 20 pt pill earns.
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
import { META_MAX_FONT_SCALE } from './metrics';

/** The HIG's minimum touch target. */
const HIT_SIZE = 44;

export function ImageCredit({
  name,
  compact = false,
}: {
  /** Outlet name, e.g. « Le Figaro ». */
  name: string;
  /** Thumbnail variant: the smaller pill, tucked closer to the corner. */
  compact?: boolean;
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
  const size = compact ? COMPACT : REGULAR;
  return (
    <Pressable
      testID="image-credit"
      accessibilityRole="button"
      accessibilityLabel={`Crédit photo : ${name}`}
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen((current) => !current)}
      style={[styles.hit, { padding: size.inset }]}
    >
      <View
        style={[
          styles.pill,
          {
            backgroundColor: dark
              ? 'rgba(0, 0, 0, 0.5)'
              : 'rgba(255, 255, 255, 0.75)',
          },
        ]}
      >
        <View style={[styles.icon, { width: size.pill, height: size.pill }]}>
          <Svg
            width={size.glyph}
            height={size.glyph}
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
              fontSize: size.text,
              paddingRight: size.textPad,
            }}
          >
            Photo : {name}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

// The web's two sizes: a 24 pt pill on heroes, 20 pt on thumbnails.
const REGULAR = { pill: 24, glyph: 15, text: 13, textPad: 12, inset: 8 };
const COMPACT = { pill: 20, glyph: 12, text: 11, textPad: 8, inset: 6 };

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
