/**
 * The Outlet's small marks (issue #229), shared by the Classement
 * directory's rows and the Outlet's own page: the Leaning dot, the site
 * badge and the paywall badge — the web's SiteBadge and PaywallBadge.
 */

import type { Leaning, Paywall } from '@prisme/domain';
import { coverageGroup } from '@prisme/domain';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { openArticle } from '@/screens/story/open-article';
import { useTheme } from '@/theme';

/** The Leaning's dot, in its Coverage group color. */
export function LeaningDot({ leaning }: { leaning: Leaning }) {
  const theme = useTheme();
  return (
    <View
      testID="leaning-dot"
      style={[styles.dot, { backgroundColor: theme[coverageGroup(leaning)] }]}
    />
  );
}

/** The site's short domain — the badge's label. */
const siteLabel = (site: string): string =>
  site
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/$/, '');

/** The Outlet's site as a badge, its short domain as the label. A
 *  directory row is one press target, so there the badge is a plain
 *  mark; on the Outlet's page it opens the site in the in-app browser. */
export function SiteBadge({
  site,
  link = false,
}: {
  site: string;
  link?: boolean;
}) {
  const theme = useTheme();
  const label = (
    <Text style={[styles.badgeText, { color: theme.muted }]}>
      {siteLabel(site)}
    </Text>
  );
  const frame = [styles.badge, { borderColor: theme.line }];
  if (!link) return <View style={frame}>{label}</View>;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => void openArticle(site, theme)}
      style={({ pressed }) => [frame, pressed && styles.pressed]}
    >
      {label}
    </Pressable>
  );
}

const PAYWALL_LABELS: Record<Paywall, string | null> = {
  none: null,
  partial: 'Partiellement payant',
  full: 'Abonnement',
};

/** The paywall notice — the web's PaywallBadge, its plain-text variant. */
export function PaywallBadge({ paywall }: { paywall: Paywall }) {
  const theme = useTheme();
  const label = PAYWALL_LABELS[paywall];
  if (!label) return null;
  return (
    <View style={[styles.badge, { borderColor: theme.line }]}>
      <Text style={[styles.badgeText, { color: theme.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { width: 10, height: 10, borderRadius: 5 },
  badge: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 11 },
  // The pills' own pressed dim (GlassPill).
  pressed: { opacity: 0.7 },
});
