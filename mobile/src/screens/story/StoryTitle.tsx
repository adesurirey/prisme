/**
 * The story page's title block (issue #221, the web's header): the
 * Section label — uppercase, small, tracked, muted — over the title.
 * Web phone sizes: 24 pt bold under a hero, 28 pt without, tight
 * leading, −0.02 em tracking. The title is the screen's header and
 * scales with Dynamic Type uncapped; the label stops at 1.3× like
 * the rest of the meta.
 */

import { SECTION_LABELS, type Story } from '@prisme/domain';
import { StyleSheet, Text, View } from 'react-native';

import { META_MAX_FONT_SCALE } from '@/cards/metrics';
import { useTheme } from '@/theme';

export function StoryTitle({
  story,
  hero,
}: {
  story: Story;
  /** The page opens on a photo: the title steps down to 24 pt. */
  hero: boolean;
}) {
  const theme = useTheme();
  return (
    <View>
      {story.section != null && (
        <Text
          maxFontSizeMultiplier={META_MAX_FONT_SCALE}
          style={[styles.section, { color: theme.muted }]}
        >
          {SECTION_LABELS[story.section]}
        </Text>
      )}
      <Text
        accessibilityRole="header"
        style={[hero ? styles.heroTitle : styles.title, { color: theme.ink }]}
      >
        {story.title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // mb-1 text-[11px] uppercase tracking-[0.08em].
  section: {
    marginBottom: 4,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0.88,
    textTransform: 'uppercase',
  },
  // text-[24px] font-bold leading-tight tracking-[-0.02em].
  heroTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    letterSpacing: -0.48,
  },
  // text-[28px] font-bold leading-snug tracking-[-0.02em].
  title: {
    fontSize: 28,
    lineHeight: 38.5,
    fontWeight: '700',
    letterSpacing: -0.56,
  },
});
