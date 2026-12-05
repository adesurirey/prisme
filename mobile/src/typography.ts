/**
 * Title tracking, per platform. The negative letter spacing on titles
 * is SF Pro's display habit — Apple tightens large sizes, and the web's
 * tracking-tight came from there. Roboto is already set tight at large
 * sizes on Android, so the same tracking squeezes it: Android keeps
 * the font's own spacing. Applied at render, next to the title's
 * style, so the platform is read when the text draws.
 */

import { Platform, type TextStyle } from 'react-native';

/** The title's iOS letter spacing; nothing on Android. */
export function titleTracking(ios: number): TextStyle {
  return Platform.OS === 'ios' ? { letterSpacing: ios } : {};
}
