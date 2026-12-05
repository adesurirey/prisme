/**
 * The scroll-edge frost of the iOS sticky header (issue #196): one
 * uniform layer of the system's ultra-thin material — the status bar's
 * own material — with no fade attempt at all. GlassView is for glass
 * *objects* (the pills); a full-width bar in Liquid Glass reads as a
 * card with a rim and a shadow, which a scroll edge must not be.
 *
 * iOS only: Android's header is Material's solid top bar (TopBar) —
 * Material has no translucent chrome.
 */

import { BlurView } from 'expo-blur';
import { StyleSheet, View, type ViewProps } from 'react-native';

export function Frosted(props: ViewProps) {
  return (
    <View
      {...props}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, props.style]}
    >
      <BlurView
        intensity={15}
        tint="systemUltraThinMaterial"
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
