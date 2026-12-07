/**
 * The static pages' shared frame (issues #195/#199): the screen chrome —
 * back and share, no mode pill (nothing on these pages reads the mode)
 * — over a scrolling body that clears the floating pills with the
 * home's own geometry (issue #196's title block). The body is the
 * caller's children: the pages are work in progress (#183) and will
 * grow rich content — images, graphs — so the frame owns the chrome
 * and the clearance, never the content's shape. The chrome renders
 * last — RN hit-tests later siblings first, so the pills win presses
 * over the scroll beneath them (the home's own ordering, issue #196).
 */

import { useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { contentTopClearance } from '@/chrome/metrics';
import { ScreenHeader } from '@/chrome/ScreenHeader';
import { openArticle } from '@/screens/story/open-article';
import { useTheme } from '@/theme';

export function StaticPage({
  title,
  shareUrl,
  onBack,
  children,
}: {
  title: string;
  shareUrl: string;
  onBack: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  // The body has left its top — Android's top bar shows its hairline.
  const [scrolled, setScrolled] = useState(false);

  return (
    <View style={[styles.container, { backgroundColor: theme.canvas }]}>
      <ScrollView
        onScroll={(event) => setScrolled(event.nativeEvent.contentOffset.y > 0)}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.content,
          {
            // Below the floating pills — the home list's own clearance.
            // The header here is the pills alone (no title block to
            // outgrow), so the default block is the right measure.
            paddingTop: contentTopClearance(insets.top),
            paddingBottom: insets.bottom + 32,
          },
        ]}
      >
        <Text style={[styles.title, { color: theme.ink }]}>{title}</Text>
        {children}
      </ScrollView>
      <ScreenHeader onBack={onBack} shareUrl={shareUrl} scrolled={scrolled} />
    </View>
  );
}

/** A paragraph of the pages' prose — the shared body text style.
 *  Inline links nest inside as `Text` (issue #229). Rich content
 *  (images, graphs) renders as plain children. */
export function Prose({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <Text style={[styles.prose, { color: theme.prose }]}>{children}</Text>;
}

/** The inline link's look, nested in a paragraph (issue #229): the
 *  web's hover state as its resting state — ink over the prose color,
 *  semibold, no underline — dimmed to `faint` while pressed. A nested
 *  `Text` is a span of its paragraph, not a view: it takes no opacity,
 *  so the press feedback is a color. */
function InlineLink({
  onPress,
  children,
}: {
  onPress: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  const [pressed, setPressed] = useState(false);
  return (
    <Text
      accessibilityRole="link"
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[styles.link, { color: pressed ? theme.faint : theme.ink }]}
    >
      {children}
    </Text>
  );
}

/** An inline link to the other static page. A web link to a section
 *  anchor (`/methode/#angle-mort`) opens the page at its top: no
 *  scroll-to-anchor (issue #229). */
export function RouteLink({
  route,
  children,
}: {
  route: '/classement' | '/methode';
  children: ReactNode;
}) {
  const router = useRouter();
  return <InlineLink onPress={() => router.push(route)}>{children}</InlineLink>;
}

/** An inline link out of the app: it opens in the in-app browser, as
 *  the Articles do (issue #229). */
export function ExternalLink({
  url,
  children,
}: {
  url: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <InlineLink onPress={() => void openArticle(url, theme)}>
      {children}
    </InlineLink>
  );
}

/** One titled section of a page — the web's `<section>` + `<h2>`, the
 *  same 40pt break between sections (issue #229). */
export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <Text
        accessibilityRole="header"
        style={[styles.heading, { color: theme.ink }]}
      >
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 14 },
  title: {
    fontSize: 26,
    fontWeight: '800',
    marginVertical: 18,
  },
  prose: { fontSize: 16, lineHeight: 26 },
  link: { fontWeight: '600' },
  // The content gap (14) plus this margin: the web's mt-10 between
  // sections; inside, the web's space-y-4.
  section: { marginTop: 26, gap: 16 },
  heading: { fontSize: 16, fontWeight: '600' },
});
