/**
 * The story page's coverage block (issue #221): the full meta line —
 * 96 pt bar, dominant rate, « N médias sur M » — then the Blindspot
 * pills, when any. The bar follows the app's mode (CoverageBar's
 * 300 ms width animation, instant under Reduce Motion).
 *
 * Spoken as the cards speak: the line is one element carrying the
 * Couverture counts, and each pill — a plain badge, with no hover
 * tooltip on touch — speaks its Blindspot sentence.
 */

import {
  blindspots,
  coverageCounts,
  exposureShares,
  type Outlet,
  reportingOutletIds,
  type Story,
} from '@prisme/domain';
import { StyleSheet, View } from 'react-native';

import { BlindspotPill, blindspotHint } from '@/cards/BlindspotPill';
import { CoverageMeta } from '@/cards/CoverageMeta';
import { coverageLabel } from '@/cards/spoken';

export function StoryCoverage({
  story,
  outletsById,
  hero,
}: {
  story: Story;
  outletsById: Map<string, Outlet>;
  /** The page opens on a photo: the web's tighter gap under the title. */
  hero: boolean;
}) {
  // The Outlets in the config — the « sur M » of the line.
  const totalOutlets = outletsById.size;
  const counts = coverageCounts(story.articles, outletsById);
  const shares = exposureShares(story.articles, outletsById);
  const reporting = reportingOutletIds(story.articles).size;
  const spots = blindspots(counts);
  return (
    <View style={hero ? styles.afterHeroTitle : styles.afterTitle}>
      <View
        accessible
        accessibilityLabel={coverageLabel(counts, reporting, totalOutlets)}
      >
        <CoverageMeta
          variant="full"
          counts={counts}
          shares={shares}
          reporting={reporting}
          totalOutlets={totalOutlets}
        />
      </View>
      {spots.length > 0 && (
        <View style={styles.pills}>
          {spots.map((leaning) => (
            <View
              key={leaning}
              accessible
              accessibilityLabel={blindspotHint(leaning)}
            >
              <BlindspotPill leaning={leaning} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // mt-3 under a hero's title, mt-4 without.
  afterHeroTitle: { marginTop: 12 },
  afterTitle: { marginTop: 16 },
  // mt-3 flex flex-wrap gap-2.
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
});
