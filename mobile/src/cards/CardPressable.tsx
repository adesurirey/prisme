/**
 * The cards' press (issue #211, amended on the simulator): the whole
 * card is one button. iOS draws nothing: a tap pushes the Story at
 * once, and the push is the feedback, as on the App Store's list items.
 * A highlight would only flash for a frame before the push covers it.
 * Android draws the app's shared ripple (`useRipple`, the `line`
 * token, as on the chrome), in the foreground so it washes over the
 * thumbnail too. No scale, no haptics.
 *
 * This deviates from #211's « surface-token highlight »: `surface` is
 * one step off `canvas` (`#ffffff` on `#fcfcfc` in light), invisible
 * under a finger. Used by the list card and the hero (#212), over its
 * image.
 */

import type { ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { useRipple } from '@/theme';

export function CardPressable({
  accessibilityLabel,
  accessibilityHint,
  role = 'button',
  expanded,
  onPress,
  style,
  children,
}: {
  accessibilityLabel: string;
  accessibilityHint?: string;
  /** A row that leaves the app is a link (issue #223). */
  role?: 'button' | 'link';
  /** A disclosure's state, announced with the button (issue #223). */
  expanded?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const ripple = useRipple({ foreground: true });
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={expanded == null ? undefined : { expanded }}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      // Ignored on iOS: no press effect there.
      android_ripple={ripple}
      style={style}
    >
      {children}
    </Pressable>
  );
}
