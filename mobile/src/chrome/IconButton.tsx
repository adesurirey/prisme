/**
 * The header's icon-only buttons — back, share, menu. iOS: the glass
 * pill square (GlassPill). Android: Material's standard icon button —
 * no container, no border, a 48dp touch target and the round
 * borderless ripple of the 40dp state layer. On Android the chrome is
 * the bar (TopBar), not the buttons: an outlined circle around every
 * glyph is the iOS glass with its glass taken away.
 */

import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';

import { useRipple } from '@/theme';

import { GlassPill } from './GlassPill';
import { ICON_BUTTON_SIZE, PILL_SIZE } from './metrics';

/** Material's state layer: a 40dp circle inside the 48dp target. */
const STATE_LAYER_RADIUS = 20;

/** Material's disabled content opacity. */
const DISABLED_OPACITY = 0.38;

export function IconButton({
  onPress,
  accessibilityLabel,
  testID,
  disabled,
  children,
}: {
  onPress: () => void;
  accessibilityLabel: string;
  testID?: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const ripple = useRipple();

  if (Platform.OS !== 'android') {
    return (
      <GlassPill
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        disabled={disabled}
        onPress={onPress}
        style={styles.square}
      >
        {children}
      </GlassPill>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{
        ...ripple,
        borderless: true,
        radius: STATE_LAYER_RADIUS,
      }}
      style={[styles.bare, disabled && styles.disabled]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  square: {
    width: PILL_SIZE,
    height: PILL_SIZE,
    paddingHorizontal: 0,
  },
  bare: {
    width: ICON_BUTTON_SIZE,
    height: ICON_BUTTON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: DISABLED_OPACITY,
  },
});
