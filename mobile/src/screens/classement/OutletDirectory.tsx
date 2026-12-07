/**
 * « Média par média » (issue #229): the Classement page's Outlet
 * directory, one group per Leaning in display order — the web page's
 * own section, ported. The data is the bundled Outlet config
 * (`@prisme/domain`): notes, sources, readership and TDM never travel
 * in outlets.json (ADR-0043).
 *
 * Keep in sync with web/src/pages/classement-politique-des-medias.astro.
 */

import {
  coverageGroup,
  frenchTypography,
  LEANING_LABELS,
  type Leaning,
  leaningOrder,
  type OutletConfig,
  outlets,
  type Paywall,
} from '@prisme/domain';
import { formatParisDate } from '@prisme/format';
import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ExternalLink, Prose } from '@/screens/static-page';
import { openArticle } from '@/screens/story/open-article';
import { useRipple, useTheme } from '@/theme';

/** The group's count line — « rattachés » names the camp the
 *  centre bands join (the three Coverage groups). */
function countLine(leaning: Leaning, count: number): string {
  const suffix =
    leaning === 'centre-gauche'
      ? ', rattachés à la gauche'
      : leaning === 'centre-droite'
        ? ', rattachés à la droite'
        : '';
  return `${count} médias${suffix}`;
}

const PAYWALL_LABELS: Record<Paywall, string | null> = {
  none: null,
  partial: 'Partiellement payant',
  full: 'Abonnement',
};

/** The Outlet's site as a badge — the short domain as its label, the
 *  web's SiteBadge; it opens the site in the in-app browser. */
function SiteBadge({ site }: { site: string }) {
  const theme = useTheme();
  const label = site
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/$/, '');
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => void openArticle(site, theme)}
      style={[styles.badge, { borderColor: theme.line }]}
    >
      <Text style={[styles.badgeText, { color: theme.muted }]}>{label}</Text>
    </Pressable>
  );
}

/** The paywall notice — the web's PaywallBadge, its plain-text variant. */
function PaywallBadge({ paywall }: { paywall: Paywall }) {
  const theme = useTheme();
  const label = PAYWALL_LABELS[paywall];
  if (!label) return null;
  return (
    <View style={[styles.badge, { borderColor: theme.line }]}>
      <Text style={[styles.badgeText, { color: theme.muted }]}>{label}</Text>
    </View>
  );
}

const tdmLabel = (tdm: OutletConfig['tdm']): string =>
  tdm.reserved === true
    ? 'opposition déclarée'
    : tdm.reserved === false
      ? 'aucune opposition déclarée'
      : 'non déterminé';

const longDate = (isoDate: string): string =>
  formatParisDate(new Date(isoDate), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

/** What backs the Outlet's Leaning and presence: its sources, its
 *  audience and its TDM check — the web's `<details>` body. */
function SourcesAndAudience({ outlet }: { outlet: OutletConfig }) {
  const theme = useTheme();
  const { readership } = outlet;
  const evidence = frenchTypography(readership.evidence);
  return (
    <View style={styles.disclosed}>
      {outlet.leaningSources.map((source) => (
        <View key={source.url} style={styles.source}>
          <Prose>
            <ExternalLink url={source.url}>
              {frenchTypography(source.title)}
            </ExternalLink>
            <Text style={{ color: theme.muted }}>
              {` — ${source.author}${source.date ? `, ${source.date}` : ''}`}
            </Text>
          </Prose>
          <Prose>{frenchTypography(source.takeaway)}</Prose>
        </View>
      ))}
      <Prose>
        {'Audience\u00a0: '}
        {readership.url ? (
          <ExternalLink url={readership.url}>{evidence}</ExternalLink>
        ) : (
          evidence
        )}
      </Prose>
      <Prose>
        {`Fouille de textes et de données (TDM)\u00a0: ${tdmLabel(outlet.tdm)}, vérifié le ${longDate(outlet.tdm.checkedAt)}`}
      </Prose>
    </View>
  );
}

function OutletEntry({ outlet }: { outlet: OutletConfig }) {
  const theme = useTheme();
  const ripple = useRipple();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.entry}>
      <View style={styles.entryHeading}>
        <Text style={[styles.outletName, { color: theme.ink }]}>
          {outlet.name}
        </Text>
        <SiteBadge site={outlet.site} />
        <PaywallBadge paywall={outlet.paywall} />
      </View>
      <Prose>{frenchTypography(outlet.leaningNote)}</Prose>
      {/* Collapsed by default, like the web's <details>. */}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        android_ripple={ripple}
        onPress={() => setOpen(!open)}
        style={styles.toggle}
      >
        <ChevronRight
          size={10}
          strokeWidth={1.5}
          color={theme.muted}
          style={open ? styles.chevronOpen : undefined}
        />
        <Text style={[styles.toggleText, { color: theme.muted }]}>
          Sources et audience
        </Text>
      </Pressable>
      {open && <SourcesAndAudience outlet={outlet} />}
    </View>
  );
}

export function OutletDirectory() {
  const theme = useTheme();
  return (
    <View style={styles.groups}>
      {leaningOrder.map((leaning) => {
        const members = outlets.filter((o) => o.leaning === leaning);
        return (
          <View key={leaning} testID={`leaning-group-${leaning}`}>
            <View style={styles.groupHeading}>
              <View
                testID="leaning-dot"
                style={[
                  styles.dot,
                  { backgroundColor: theme[coverageGroup(leaning)] },
                ]}
              />
              <Text
                accessibilityRole="header"
                style={[styles.groupLabel, { color: theme.ink }]}
              >
                {LEANING_LABELS[leaning]}
              </Text>
              <Text style={[styles.groupCount, { color: theme.muted }]}>
                {countLine(leaning, members.length)}
              </Text>
            </View>
            <View style={styles.entries}>
              {members.map((outlet) => (
                <OutletEntry key={outlet.id} outlet={outlet} />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // The web's mt-10 between groups (mt-6 above the first: the section
  // gap already gives 16).
  groups: { gap: 40, marginTop: 8 },
  groupHeading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 10,
    rowGap: 2,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  groupLabel: { fontSize: 16, fontWeight: '600' },
  groupCount: { fontSize: 16 },
  // The web's mt-5 under the group heading, gap-7 between outlets.
  entries: { marginTop: 20, gap: 28 },
  entry: { gap: 4 },
  entryHeading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 10,
    rowGap: 4,
  },
  outletName: { fontSize: 16, fontWeight: '500' },
  badge: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 11 },
  // The web's mt-2 above the toggle (the entry's gap gives 4).
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: 4,
  },
  // The web's open summary turns its chevron a quarter of the way down.
  chevronOpen: { transform: [{ rotate: '45deg' }] },
  toggleText: { fontSize: 13 },
  // The web's mt-3, pl-4 and space-y-3.
  disclosed: { marginTop: 8, paddingLeft: 16, gap: 12 },
  source: { gap: 2 },
});
