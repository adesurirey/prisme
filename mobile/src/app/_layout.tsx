import { dark, light } from '@prisme/tokens';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { SplashGate } from '@/boot/splash-gate';
import { EditionProvider } from '@/data/edition';
import { ModeProvider } from '@/mode/mode';
import { ReadBaselineProvider } from '@/trending/read-baseline';

/**
 * « À la une » anchors the root Stack: a cold deep link (a shared Story,
 * a universal link) opens its route above the home, so back and
 * swipe-back always have somewhere to go — never a dead end.
 */
export const unstable_settings = { initialRouteName: 'index' };

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const palette = colorScheme === 'dark' ? dark : light;
  const base = colorScheme === 'dark' ? DarkTheme : DefaultTheme;
  // The navigation container paints `background` behind every scene —
  // its default grays showed at the page card's rounded corners while
  // the tile was open (issue #198): the notch behind the curve must be
  // the same canvas as the tile, or the corners read as a dark wedge.
  const theme = {
    ...base,
    colors: { ...base.colors, background: palette.canvas },
  };
  // The native root view (Android decor view, iOS root view controller)
  // shows wherever no scene covers it — behind sheets, during
  // transitions. Paint it the canvas too, and repaint on a scheme flip:
  // expo-system-ui only sets a static black/white at launch.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(palette.canvas).catch(() => undefined);
  }, [palette.canvas]);

  return (
    <ModeProvider>
      <ReadBaselineProvider>
        <EditionProvider>
          <SplashGate />
          <ThemeProvider value={theme}>
            <StatusBar style="auto" />
            {/* Burger-only navigation (issue #195): the root Stack owns every
              route — no tab bar anywhere, and the native header stays
              hidden behind the custom chrome. */}
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="classement" />
              <Stack.Screen name="classement/[outlet]" />
              <Stack.Screen name="methode" />
              <Stack.Screen name="[day]/[slug]" />
            </Stack>
          </ThemeProvider>
        </EditionProvider>
      </ReadBaselineProvider>
    </ModeProvider>
  );
}
