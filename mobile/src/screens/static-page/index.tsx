/**
 * The static pages' screen (issue #229): Méthode and Classement render
 * the live web pages in a WebView — one copy, the site's — under the
 * app's own chrome: back and share pills, no mode pill (nothing on
 * these pages reads the mode). The WebView loads the page in the web's
 * app mode (no site chrome), padded to clear the floating pills and the
 * home indicator, so the page scrolls under the pills like every other
 * screen. The share pill offers the plain public URL. The chrome
 * renders last — RN hit-tests later siblings first, so the pills win
 * presses over the page beneath them (issue #199).
 */

import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import { screenContentTop } from '@/chrome/metrics';
import { ScreenHeader } from '@/chrome/ScreenHeader';
import {
  appModeUrl,
  STATIC_PAGE_WEB_URLS,
  type StaticPageRoute,
} from '@/data/pages';
import { openArticle } from '@/screens/story/open-article';
import { useRipple, useTheme } from '@/theme';

import { routeLink } from './route-link';

export function StaticPage({ route }: { route: StaticPageRoute }) {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const webUrl = STATIC_PAGE_WEB_URLS[route];
  // The page's title sits where a Story's does: below the pills (iOS),
  // or the bar's edge plus its breathing gap (Android, StoryBody's
  // belowEdge). App mode drops the page's own top padding.
  const pageUrl = appModeUrl(webUrl, {
    top:
      screenContentTop(insets.top) +
      (Platform.OS === 'android' ? ANDROID_TITLE_GAP : 0),
    bottom: insets.bottom,
  });
  const ripple = useRipple();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  // Each retry mounts a fresh WebView — a clean load of the page.
  const [attempt, setAttempt] = useState(0);

  // The Android bar's hairline once the page has left its top.
  const [scrolled, setScrolled] = useState(false);

  const fail = () => setStatus('error');
  const retry = () => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  };

  // Only the page itself loads here; its links leave for the native
  // routes or the in-app browser (route-link.ts).
  const shouldStartLoad = ({ url }: WebViewNavigation): boolean => {
    const link = routeLink(url, pageUrl);
    if (link.kind === 'push') router.push(link.route);
    if (link.kind === 'browser') void openArticle(link.url, theme);
    return link.kind === 'stay';
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.canvas }]}>
      <WebView
        key={attempt}
        source={{ uri: pageUrl }}
        style={{ backgroundColor: theme.canvas }}
        // Android finishes a failed page too: its load keeps the error.
        onLoad={() => setStatus((s) => (s === 'error' ? s : 'ready'))}
        onError={fail}
        onHttpError={fail}
        onShouldStartLoadWithRequest={shouldStartLoad}
        onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) =>
          setScrolled(event.nativeEvent.contentOffset.y > 0)
        }
        // The page pads itself (app mode): no system inset on top.
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
      />
      {status === 'loading' && (
        // The canvas over the WebView until the page has painted — no
        // white flash — with the spinner the home loads under.
        <View
          testID="static-page-loading"
          style={[styles.cover, { backgroundColor: theme.canvas }]}
        >
          <ActivityIndicator size="large" />
        </View>
      )}
      {status === 'error' && (
        <View style={[styles.cover, { backgroundColor: theme.canvas }]}>
          <Text style={[styles.message, { color: theme.muted }]}>
            Impossible de charger la page.
          </Text>
          <Pressable
            accessibilityRole="button"
            android_ripple={ripple}
            onPress={retry}
            style={[styles.retry, { borderColor: theme.lineStrong }]}
          >
            <Text style={[styles.retryLabel, { color: theme.ink }]}>
              Réessayer
            </Text>
          </Pressable>
        </View>
      )}
      <ScreenHeader
        onBack={() => router.back()}
        shareUrl={webUrl}
        scrolled={scrolled}
      />
    </View>
  );
}

/** Under Android's bar edge, a plain title breathes (StoryBody's pt-4). */
const ANDROID_TITLE_GAP = 16;

const styles = StyleSheet.create({
  container: { flex: 1 },
  cover: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingHorizontal: 32,
  },
  message: { fontSize: 16, textAlign: 'center' },
  retry: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 10,
    overflow: 'hidden',
  },
  retryLabel: { fontSize: 15, fontWeight: '600' },
});
