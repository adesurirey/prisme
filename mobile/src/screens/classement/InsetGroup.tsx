/**
 * The Classement page's lists (issue #229), iOS Settings' inset-grouped
 * style in the app's own tokens: a rounded card of the raised `surface`
 * behind a `line` border (the pills' own frame), hairline separators
 * between the rows, inset to the row's text. A row with `onPress` is
 * one press target ending in a chevron — highlighted while pressed on
 * iOS, rippled on Android, like every pressable in the app.
 */

import { Children, isValidElement, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { useRipple, useTheme } from '@/theme';

/** The row's horizontal padding — the separators' inset too. */
const ROW_INSET = 16;

export function InsetGroup({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const rows = Children.toArray(children);
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.line },
      ]}
    >
      {rows.map((row, index) => (
        <View key={isValidElement(row) ? row.key : index}>
          {index > 0 && (
            <View
              testID="inset-group-separator"
              style={[styles.separator, { backgroundColor: theme.lineStrong }]}
            />
          )}
          {row}
        </View>
      ))}
    </View>
  );
}

export function InsetGroupRow({
  onPress,
  children,
}: {
  onPress?: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  const ripple = useRipple();
  if (onPress == null) {
    return (
      <View style={styles.row}>
        <View style={styles.rowContent}>{children}</View>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={ripple}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && Platform.OS !== 'android' && { backgroundColor: theme.line },
      ]}
    >
      <View style={styles.rowContent}>{children}</View>
      <Text style={[styles.chevron, { color: theme.faint }]}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Clips the pressed highlight and the ripple to the rounded corners.
  card: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: ROW_INSET },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingVertical: 11,
    paddingHorizontal: ROW_INSET,
    gap: 12,
  },
  rowContent: { flex: 1, gap: 4 },
  chevron: { fontSize: 22, lineHeight: 24 },
});
