/**
 * An Outlet's page (issue #229): pushed from its row in the Classement
 * directory, on the shared static-page frame — the Outlet's name, its
 * Leaning and marks, its Leaning note, then what backs them: sources,
 * audience and TDM check (the web's « Sources et audience »
 * disclosure, given its own screen). The data is the bundled Outlet
 * config (`@prisme/domain`), never outlets.json (ADR-0043). The web
 * has no per-Outlet page: the share offers the Outlet's anchor on the
 * Classement page.
 *
 * Keep in sync with web/src/pages/classement-politique-des-medias.astro.
 */

import {
  frenchTypography,
  LEANING_LABELS,
  type OutletConfig,
  outlets,
} from '@prisme/domain';
import { formatParisDate } from '@prisme/format';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { ScreenHeader } from '@/chrome/ScreenHeader';
import { CLASSEMENT_WEB_URL, outletWebUrl } from '@/data/pages';
import {
  ExternalLink,
  Prose,
  Section,
  StaticPage,
} from '@/screens/static-page';
import { useTheme } from '@/theme';

import { LeaningDot, PaywallBadge, SiteBadge } from './outlet-badges';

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

export function OutletPage({ outletId }: { outletId: string }) {
  const router = useRouter();
  const theme = useTheme();
  const outlet = outlets.find((o) => o.id === outletId);

  if (outlet == null) {
    // A stale or mistyped link: the Story's own dead end, back to safety.
    return (
      <View style={[styles.container, { backgroundColor: theme.canvas }]}>
        <View style={styles.deadEnd} testID="outlet-unknown">
          <Text style={[styles.message, { color: theme.ink }]}>
            Ce média ne figure pas dans le classement.
          </Text>
        </View>
        <ScreenHeader
          onBack={() => router.back()}
          shareUrl={CLASSEMENT_WEB_URL}
          scrolled={false}
        />
      </View>
    );
  }

  const { readership } = outlet;
  const evidence = frenchTypography(readership.evidence);
  return (
    <StaticPage
      title={outlet.name}
      shareUrl={outletWebUrl(outlet.id)}
      onBack={() => router.back()}
    >
      <View style={styles.marks}>
        <View testID="outlet-leaning" style={styles.leaning}>
          <LeaningDot leaning={outlet.leaning} />
          <Text style={[styles.leaningLabel, { color: theme.ink }]}>
            {LEANING_LABELS[outlet.leaning]}
          </Text>
        </View>
        <SiteBadge site={outlet.site} link />
        <PaywallBadge paywall={outlet.paywall} />
      </View>
      <Prose>{frenchTypography(outlet.leaningNote)}</Prose>
      <Section title="Sources et audience">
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
      </Section>
    </StaticPage>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  deadEnd: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  message: { fontSize: 18, lineHeight: 26, textAlign: 'center' },
  // Tucked under the title, like the Classement's « Mis à jour le … ».
  marks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 10,
    rowGap: 4,
    marginTop: -24,
  },
  leaning: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  leaningLabel: { fontSize: 16, fontWeight: '600' },
  source: { gap: 2 },
});
