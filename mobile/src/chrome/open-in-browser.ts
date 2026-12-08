/**
 * Opens a URL in the system's in-app browser (issue #223):
 * SFSafariViewController on iOS, Custom Tabs on Android — the surface the
 * installed PWA uses for `target="_blank"`. Articles open here, and so do
 * the static pages' outbound links (issue #229). Themed with the palette;
 * if the browser cannot open, the system handles the URL.
 */

import type { Palette } from '@prisme/tokens';
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

export async function openInBrowser(
  url: string,
  theme: Palette,
): Promise<void> {
  try {
    await WebBrowser.openBrowserAsync(url, {
      toolbarColor: theme.canvas,
      controlsColor: theme.ink,
      secondaryToolbarColor: theme.canvas,
    });
  } catch {
    await Linking.openURL(url).catch(() => undefined);
  }
}
