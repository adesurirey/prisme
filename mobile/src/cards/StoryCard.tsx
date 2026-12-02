/**
 * One Story in a sort's list (issue #211, ported from the web's
 * StoryCard): the title, the coverage meta line, the Blindspot pills
 * and the 16:9 thumbnail on the right. No Section. The Story's age
 * (from its founding, the same clock on every sort) rides the meta
 * line after the media count. No separators: the cards' padding spaces
 * the list.
 *
 * The native fixes over the web card: the whole card is one button,
 * pushing at once on iOS and rippling on Android (CardPressable); the
 * photo credit is a tap-to-unfold ⓘ that never opens the Story
 * (ImageCredit); the Blindspot sentence — a hover tooltip on the web —
 * is spoken in the card's accessibility label. Titles scale with
 * Dynamic Type uncapped, the meta line and pills stop at 1.3×;
 * everything wraps, nothing truncates.
 *
 * `badge` is the « Faits nouveaux » slot above the title, filled by
 * #210 — empty, it takes no room.
 */

import {
  blindspots,
  type CoverageGroup,
  coverageCounts,
  coverageOrder,
  exposureShares,
  formatStoryAge,
  foundingInstant,
  LEANING_LABELS,
  type Outlet,
  pickStoryImage,
  reportingOutletIds,
  type Story,
} from '@prisme/domain';
import { memo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';

import { BlindspotPill, blindspotHint } from './BlindspotPill';
import { CardPressable } from './CardPressable';
import { CoverageMeta, mediaCount } from './CoverageMeta';
import { ImageCredit } from './ImageCredit';
import { StoryImage } from './StoryImage';

/** The spoken coverage — the web meta's aria-label, its breakdown
 *  comma-separated for speech. The Couverture always: the default
 *  meaning never silently changes with the mode. */
function coverageLabel(
  counts: Record<CoverageGroup, number>,
  reporting: number,
  totalOutlets: number,
): string {
  const breakdown = coverageOrder
    .map((group) => `${counts[group]} ${LEANING_LABELS[group].toLowerCase()}`)
    .join(', ');
  return `Couverture : ${mediaCount(reporting)} sur ${totalOutlets} — ${breakdown}`;
}

/** The age read aloud: « il y a 1h ». */
function spokenAge(age: string): string {
  return age === '' ? '' : `il y a ${age}`;
}

export const StoryCard = memo(function StoryCard({
  story,
  outletsById,
  totalOutlets,
  onPress,
  badge,
}: {
  story: Story;
  outletsById: Map<string, Outlet>;
  /** Outlets in the config — the « sur N » of the spoken coverage. */
  totalOutlets: number;
  /** Stable across renders (the card is memoised): it gets the Story. */
  onPress: (story: Story) => void;
  badge?: ReactNode;
}) {
  const theme = useTheme();
  const counts = coverageCounts(story.articles, outletsById);
  const shares = exposureShares(story.articles, outletsById);
  const reporting = reportingOutletIds(story.articles).size;
  const spots = blindspots(counts);
  const age = formatStoryAge(foundingInstant(story));
  const image = pickStoryImage(story);
  const imageOutlet = image && outletsById.get(image.outletId);

  const label = [
    story.title,
    spokenAge(age),
    coverageLabel(counts, reporting, totalOutlets),
    ...spots.map(blindspotHint),
  ].join('. ');

  return (
    <CardPressable
      accessibilityLabel={`${label}.`}
      onPress={() => onPress(story)}
      style={styles.card}
    >
      <View style={styles.text}>
        {badge != null && <View style={styles.badge}>{badge}</View>}
        <Text style={[styles.title, { color: theme.ink }]}>{story.title}</Text>
        <View style={styles.meta}>
          <CoverageMeta
            counts={counts}
            shares={shares}
            reporting={reporting}
            age={age}
          />
        </View>
        {spots.length > 0 && (
          <View style={styles.pills}>
            {spots.map((leaning) => (
              <BlindspotPill key={leaning} leaning={leaning} />
            ))}
          </View>
        )}
      </View>
      {/* Every card has a thumbnail, as on the web: a Story with no
          image draws StoryImage's Prisme mark placeholder, and no
          credit — there is no photo to credit. */}
      <View testID="story-thumbnail" style={styles.thumbnail}>
        <StoryImage
          uri={image?.imageUrl}
          recyclingKey={story.id}
          style={styles.image}
        />
        {imageOutlet != null && <ImageCredit name={imageOutlet.name} compact />}
      </View>
    </CardPressable>
  );
});

const styles = StyleSheet.create({
  // The web card: px-5 py-5, gap-4 between the text and the image.
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  text: {
    flex: 1,
    minWidth: 0,
  },
  badge: {
    marginBottom: 4,
  },
  // text-[16px] font-semibold leading-snug tracking-[-0.01em].
  title: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: -0.16,
  },
  meta: {
    marginTop: 8,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  // Top-aligned with the title's first line, as on the web: the
  // thumbnails hold one steady column whatever each card's height.
  thumbnail: {
    alignSelf: 'flex-start',
  },
  // h-18 w-32 rounded-md: 128 × 72, 16:9.
  image: {
    width: 128,
    height: 72,
    borderRadius: 6,
  },
});
