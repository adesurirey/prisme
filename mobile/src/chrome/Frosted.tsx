/**
 * The scroll-edge frost of the sticky header (issue #196): one uniform
 * layer of the system's ultra-thin material — the status bar's own
 * material — with no fade attempt at all. GlassView is for glass
 * *objects* (the pills); a full-width bar in Liquid Glass reads as a
 * card with a rim and a shadow, which a scroll edge must not be.
 *
 * Android: Material has no translucent chrome — a top bar is a solid
 * surface — and the BlurView renders nothing inside the header's melt
 * mask anyway (content printed straight through the title). A
 * canvas-colored bar stands in, kept RGBA so the header holds a
 * whisper of the list running under it; the melt mask fades it out
 * unchanged.
 */

import { BlurView } from 'expo-blur';
import { Platform, StyleSheet, View, type ViewProps } from 'react-native';

import { useTheme } from '@/theme';

/** The header bar's alpha byte over the canvas — the one dial for
 *  Android's see-through. FF = opaque shelf, 00 = invisible; E6 (90%)
 *  keeps the title crisp while the ghost of a scrolled row stays just
 *  readable under it. Tune this byte to taste. */
const ANDROID_HEADER_ALPHA = 'E6';

export function Frosted(props: ViewProps) {
  const theme = useTheme();

  if (Platform.OS === 'android') {
    return (
      <View
        {...props}
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          props.style,
          { backgroundColor: `${theme.canvas}${ANDROID_HEADER_ALPHA}` },
        ]}
      />
    );
  }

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
