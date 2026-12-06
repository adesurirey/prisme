/**
 * The story page's « Publié … mis à jour … » line (issue #221): the
 * wording is shared with the web (`publishedLine`, @prisme/format),
 * computed at render with the device clock — « aujourd’hui » and
 * « hier » refresh on the next open or refresh, no live ticking. Faint
 * under a hero, muted without, as on the web. Capped at 1.3× like the
 * meta line.
 */

import type { Story } from '@prisme/domain';
import { publishedLine } from '@prisme/format';
import { StyleSheet, Text } from 'react-native';

import { META_MAX_FONT_SCALE } from '@/cards/metrics';
import { useTheme } from '@/theme';

export function PublishedLine({
  story,
  hero,
}: {
  story: Story;
  hero: boolean;
}) {
  const theme = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={META_MAX_FONT_SCALE}
      style={[styles.line, { color: hero ? theme.faint : theme.muted }]}
    >
      {/* The web's « newest Article » is the first of the Story's list. */}
      {publishedLine(story.createdAt, story.articles[0]?.publishedAt)}
    </Text>
  );
}

const styles = StyleSheet.create({
  // mt-2 text-[13px].
  line: { marginTop: 8, fontSize: 13, lineHeight: 18 },
});
