/**
 * The cards' press (issue #211): the whole card is one button, its
 * pressed state the `surface` token washing in behind it — no scale, no
 * haptics, the web card's hover surface turned into a touch highlight.
 * Shared by the list card and the hero (#212).
 */

import type { ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

export function CardPressable({
  accessibilityLabel,
  onPress,
  style,
  children,
}: {
  accessibilityLabel: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        style,
        pressed && { backgroundColor: theme.surface },
      ]}
    >
      {children}
    </Pressable>
  );
}
