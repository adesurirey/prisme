/**
 * A pill over a photo (issue #210): a real blur on iOS, the
 * translucent fill elsewhere. The hero's two pills — « Faits nouveaux »
 * and the ⓘ credit — are the only blur views in the lists: one hero per
 * sort page, so the cost is bounded. A blur per list card is not (each
 * one is a GPU pass over whatever scrolls beneath it), so the cards'
 * thumbnails keep the plain fill (ImageCredit `compact`). Android takes
 * the fill too — BlurView is unreliable there (see Frosted).
 */

import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import {
  Platform,
  type StyleProp,
  StyleSheet,
  useColorScheme,
  View,
  type ViewStyle,
} from 'react-native';

/** The translucent fill — the cheap pill, and the Android one. */
export function pillFill(dark: boolean): string {
  return dark ? 'rgba(0, 0, 0, 0.5)' : 'rgba(255, 255, 255, 0.75)';
}

export function FrostedPill({
  style,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const dark = useColorScheme() === 'dark';
  if (Platform.OS === 'ios') {
    return (
      <BlurView
        intensity={60}
        tint={dark ? 'systemThinMaterialDark' : 'systemThinMaterialLight'}
        style={[styles.pill, style]}
      >
        {children}
      </BlurView>
    );
  }
  return (
    <View style={[styles.pill, { backgroundColor: pillFill(dark) }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  // The blur clips to the pill's own rounding.
  pill: {
    borderRadius: 999,
    overflow: 'hidden',
  },
});
