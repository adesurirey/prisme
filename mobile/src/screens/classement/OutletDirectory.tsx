/**
 * « Média par média » (issue #229): the Classement page's Outlet
 * directory, one inset group per Leaning in display order — the web
 * page's own section, ported. Each row pushes the Outlet's page
 * (`/classement/<id>`), where its note, sources, audience and TDM check
 * live. The data is the bundled Outlet config (`@prisme/domain`): notes,
 * sources, readership and TDM never travel in outlets.json (ADR-0043).
 *
 * Keep in sync with web/src/pages/classement-politique-des-medias.astro.
 */

import {
  LEANING_LABELS,
  type Leaning,
  leaningOrder,
  outlets,
} from '@prisme/domain';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';

import { InsetGroup, InsetGroupRow } from './InsetGroup';
import { LeaningDot, PaywallBadge, SiteBadge } from './outlet-badges';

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

export function OutletDirectory() {
  const theme = useTheme();
  const router = useRouter();
  return (
    <View style={styles.groups}>
      {leaningOrder.map((leaning) => {
        const members = outlets.filter((o) => o.leaning === leaning);
        return (
          <View key={leaning} testID={`leaning-group-${leaning}`}>
            <View style={styles.groupHeading}>
              <LeaningDot leaning={leaning} />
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
            <InsetGroup>
              {members.map((outlet) => (
                <InsetGroupRow
                  key={outlet.id}
                  onPress={() => router.push(`/classement/${outlet.id}`)}
                >
                  <View style={styles.outletLine}>
                    <Text style={[styles.outletName, { color: theme.ink }]}>
                      {outlet.name}
                    </Text>
                    <SiteBadge site={outlet.site} />
                    <PaywallBadge paywall={outlet.paywall} />
                  </View>
                </InsetGroupRow>
              ))}
            </InsetGroup>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // The section gap already gives 16 above the first group.
  groups: { gap: 28, marginTop: 8 },
  // Over the card, inset to the rows' text.
  groupHeading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 10,
    rowGap: 2,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  groupLabel: { fontSize: 16, fontWeight: '600' },
  groupCount: { fontSize: 16 },
  outletLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 10,
    rowGap: 4,
  },
  outletName: { fontSize: 16, fontWeight: '500' },
});
