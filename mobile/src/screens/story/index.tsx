/**
 * The story screen (issues #199, #204): the chrome — back, mode, share —
 * over the placeholder body (the body is #182). The Story is addressed by
 * its web path, `/<storyDay>/<slug>`, and resolves through the same
 * `useEdition` door every screen reads (issue #179).
 *
 * Pinned on open: the first Story the Edition resolves for this path is
 * kept for the screen's lifetime, so an hourly refresh that drops it from
 * the Edition never empties the page someone is reading. A path the
 * Edition does not carry (an old shared link, a Story that sank) shows
 * the « plus à la une » state once the Edition (cached or fresh) is
 * known — no flash while nothing has loaded, never an automatic jump to
 * the browser. A stale cache missing the Story shows that state until the
 * revalidation lands, then the page heals itself.
 *
 * The share pill carries the public URL from the path itself, so it works
 * from the first frame and on the not-found state alike.
 */

import type { Story as StoryModel } from '@prisme/domain';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { ScreenHeader } from '@/chrome/ScreenHeader';
import { useEdition } from '@/data/edition';
import { findStory, storyWebUrl } from '@/data/story';
import { useTheme } from '@/theme';

export function Story({ day, slug }: { day: string; slug: string }) {
  const { phase } = useEdition();
  const router = useRouter();
  const theme = useTheme();

  const live =
    phase.status === 'ready'
      ? findStory(day, slug, phase.snapshot.edition)
      : null;
  // Set once, during render: React re-renders at once, before paint.
  const [pinned, setPinned] = useState<StoryModel | null>(null);
  if (pinned == null && live != null) setPinned(live);

  const webUrl = storyWebUrl({ storyDay: day, slug });
  // Anything but loading with nothing to show lands here — a failed cold
  // open too: the web button is the way out, never a dead end.
  const notFound = pinned == null && live == null && phase.status !== 'loading';

  return (
    <View style={[styles.container, { backgroundColor: theme.canvas }]}>
      {notFound ? (
        <View style={styles.body} testID="story-not-found">
          <Text style={[styles.message, { color: theme.ink }]}>
            Ce sujet n’est plus à la une.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void Linking.openURL(webUrl).catch(() => undefined)}
            style={[styles.button, { borderColor: theme.line }]}
          >
            <Text style={[styles.buttonLabel, { color: theme.ink }]}>
              Lire sur leprisme.info
            </Text>
          </Pressable>
        </View>
      ) : (
        // The body is #182 — the placeholder keeps the route's 5a text.
        <View style={styles.body} testID="story-body">
          <Text style={[styles.placeholder, { color: theme.prose }]}>
            Le récit s'écrira ici — le corps de page arrive avec #182.
          </Text>
          <Text style={[styles.caption, { color: theme.prose }]}>
            {pinned != null ? pinned.title : `${day}/${slug}`}
          </Text>
        </View>
      )}
      {/* The chrome renders last — RN hit-tests later siblings first,
          so the pills win presses over the body beneath them (the
          home's own ordering, issue #196). */}
      <ScreenHeader onBack={() => router.back()} shareUrl={webUrl} mode />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 16,
  },
  placeholder: { fontSize: 16, lineHeight: 26, textAlign: 'center' },
  caption: { fontSize: 12, opacity: 0.5 },
  message: { fontSize: 18, lineHeight: 26, textAlign: 'center' },
  button: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  buttonLabel: { fontSize: 15, fontWeight: '600' },
});
