/**
 * Bullets as the web's `list-disc pl-5 gap-1.5` (issue #222): 16 pt,
 * relaxed leading, ink. Read as a list — the marker is decoration, the
 * screen reader announces the list and its items.
 */

import { Platform, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';

const LINE_HEIGHT = 26; // leading-relaxed on 16 pt.

export function BulletList({ bullets }: { bullets: string[] }) {
  const theme = useTheme();
  return (
    <View testID="bullet-list" accessibilityRole="list" style={styles.list}>
      {bullets.map((bullet) => (
        <View
          key={bullet}
          testID="bullet-item"
          // Android has no `listitem` role: an unknown role crashes the view
          // manager at mount (the list container alone is announced).
          accessibilityRole={Platform.OS === 'ios' ? 'listitem' : undefined}
          style={styles.item}
        >
          <Text
            accessible={false}
            importantForAccessibility="no"
            style={[styles.text, styles.marker, { color: theme.ink }]}
          >
            •
          </Text>
          <Text style={[styles.text, styles.bullet, { color: theme.ink }]}>
            {bullet}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** A lone difference reads as a paragraph, same typography. */
export function Paragraph({ children }: { children: string }) {
  const theme = useTheme();
  return <Text style={[styles.text, { color: theme.ink }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  // gap-1.5.
  list: { gap: 6 },
  item: { flexDirection: 'row' },
  text: { fontSize: 16, lineHeight: LINE_HEIGHT },
  // pl-5: the hanging indent.
  marker: { width: 20 },
  bullet: { flex: 1 },
});
