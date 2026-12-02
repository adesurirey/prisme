/**
 * Theme resolution (PRD #185): system-following dark mode, colors from
 * the single token source (@prisme/tokens, issue #172). Screens style
 * directly against these palettes — no styling library, so a future
 * swap stays screen-by-screen mechanical.
 */

import { dark, light, type Palette } from '@prisme/tokens';
import {
  type PressableAndroidRippleConfig,
  useColorScheme,
} from 'react-native';

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

/**
 * The one Android press ripple (issue #211): every pressable in the app
 * (pills, sort segments, drawer rows, cards) ripples in the `line`
 * token. `foreground` draws it over the children. Cards need that,
 * because their opaque images would hide a background ripple. iOS
 * ignores the config.
 */
export function useRipple({
  foreground = false,
}: {
  foreground?: boolean;
} = {}): PressableAndroidRippleConfig {
  const theme = useTheme();
  return { color: theme.line, foreground };
}
