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
 * is spoken in the card's accessibility label. The thumbnail's corners
 * are the web's rounded-xl (12), continuous on iOS. Titles scale with
 * Dynamic Type uncapped, the meta line and pills stop at 1.3×;
 * everything wraps, nothing truncates.
 *
 * `trending` fills the slot above the title with the « Faits nouveaux »
 * badge (issue #210) — off, the slot takes no room — and speaks it: the
 * label starts with « Faits nouveaux, », the badge's explanation is the
 * accessibility hint.
 */

import {
  blindspots,
  coverageCounts,
  exposureShares,
  formatStoryAge,
  foundingInstant,
  type Outlet,
  pickStoryImage,
  reportingOutletIds,
  type Story,
} from '@prisme/domain';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';

import { BlindspotPill } from './BlindspotPill';
import { CardPressable } from './CardPressable';
import { CoverageMeta } from './CoverageMeta';
import { ImageCredit } from './ImageCredit';
import { THUMBNAIL_RADIUS } from './metrics';
import { StoryImage } from './StoryImage';
import { spokenAge, storyLabel } from './spoken';
import { TRENDING_HINT, TrendingBadge, trendingLabel } from './TrendingBadge';

export const StoryCard = memo(function StoryCard({
  story,
  outletsById,
  totalOutlets,
  onPress,
  trending = false,
}: {
  story: Story;
  outletsById: Map<string, Outlet>;
  /** Outlets in the config — the « sur N » of the spoken coverage. */
  totalOutlets: number;
  /** Stable across renders (the card is memoised): it gets the Story. */
  onPress: (story: Story) => void;
  /** Badge « Faits nouveaux » (issue #210). */
  trending?: boolean;
}) {
  const theme = useTheme();
  const counts = coverageCounts(story.articles, outletsById);
  const shares = exposureShares(story.articles, outletsById);
  const reporting = reportingOutletIds(story.articles).size;
  const spots = blindspots(counts);
  const age = formatStoryAge(foundingInstant(story));
  const image = pickStoryImage(story);
  const imageOutlet = image && outletsById.get(image.outletId);

  const label = storyLabel({
    title: story.title,
    age: spokenAge(age),
    counts,
    reporting,
    totalOutlets,
  });

  return (
    <CardPressable
      accessibilityLabel={`${trending ? trendingLabel(label) : label}.`}
      accessibilityHint={trending ? TRENDING_HINT : undefined}
      onPress={() => onPress(story)}
      style={styles.card}
    >
      {/* The badge sits on top of the card, not in the text column: the
          thumbnail stays top-aligned with the title, never with the
          badge. */}
      {trending && (
        <View style={styles.badge}>
          <TrendingBadge />
        </View>
      )}
      <View style={styles.row}>
        <View style={styles.text}>
          <Text style={[styles.title, { color: theme.ink }]}>
            {story.title}
          </Text>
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
          {imageOutlet != null && (
            <ImageCredit name={imageOutlet.name} compact />
          )}
        </View>
      </View>
    </CardPressable>
  );
});

const styles = StyleSheet.create({
  // The web card: px-5 py-5, gap-4 between the text and the image.
  card: {
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  text: {
    flex: 1,
    minWidth: 0,
  },
  badge: {
    marginBottom: 8,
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
  // h-18 w-32: 128 × 72, 16:9. Rounder than the web's rounded-md (6),
  // continuous on iOS: the hero card's family (HERO_RADIUS).
  image: {
    width: 128,
    height: 72,
    borderRadius: THUMBNAIL_RADIUS,
    borderCurve: 'continuous',
  },
});
