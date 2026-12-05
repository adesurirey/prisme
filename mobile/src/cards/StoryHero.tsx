/**
 * The hero (issue #212, ported from the web's StoryHero): the first
 * Story of a sort's list, rendered big — the tutorial card. It is where
 * a first-time reader learns the leanings in full words (« Gauche
 * 67 % » on the bar), which is why the list cards can keep the initials.
 *
 * Like the web's narrow layout, the photo is full-bleed (no frame, no
 * radius): a 16:9 band with nothing written on it, the first-class
 * citizen of the card. Then, in the list's text gutter, the title (24 pt
 * bold, wraps, never truncates, scales with Dynamic Type uncapped), the
 * full-width coverage
 * bar and the « Couvert par N médias · publié il y a … » line follow
 * below it, on the canvas. The card is as tall as its text: an extreme
 * title grows it rather than truncate.
 * The « Faits nouveaux » badge (issue #210, a pill) rides the image's
 * top corner; the label then starts with « Faits nouveaux, » and the
 * badge's explanation is the accessibility hint. No photo credit on the
 * lists: the ⓘ (ImageCredit) belongs to the story page's hero.
 *
 * The whole hero is one button. No press animation, no haptics, no
 * background highlight (it could not show over the image): iOS pushes
 * the Story at once, and Android draws the cards' ripple over the image
 * (CardPressable).
 */

import {
  coverageCounts,
  exposureShares,
  formatStoryAgeLong,
  foundingInstant,
  type Outlet,
  pickStoryImage,
  reportingOutletIds,
  type Story,
} from '@prisme/domain';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { FROST_CLEARANCE } from '@/chrome/metrics';
import { useMode } from '@/mode/mode';
import { useTheme } from '@/theme';
import { titleTracking } from '@/typography';

import { CardPressable } from './CardPressable';
import { CoverageBar } from './CoverageBar';
import { mediaCount } from './CoverageMeta';
import { coverageReading } from './coverage-reading';
import { HERO_PHOTO_RATIO, META_MAX_FONT_SCALE } from './metrics';
import { StoryImage } from './StoryImage';
import { storyLabel } from './spoken';
import { TRENDING_HINT, TrendingBadge, trendingLabel } from './TrendingBadge';

/** A hero needs an image: a Story without one stays a regular card
 *  (web parity). */
export function hasHeroImage(story: Story): boolean {
  return pickStoryImage(story) != null;
}

export function StoryHero({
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
  /** Stable across renders: it gets the Story. */
  onPress: (story: Story) => void;
  /** Badge « Faits nouveaux » (issue #210), top-left of the image. */
  trending?: boolean;
}) {
  const theme = useTheme();
  const { mode } = useMode();

  const counts = coverageCounts(story.articles, outletsById);
  const reading = coverageReading(
    counts,
    exposureShares(story.articles, outletsById),
    mode,
  );
  const reporting = reportingOutletIds(story.articles).size;
  const age = formatStoryAgeLong(foundingInstant(story));
  const image = pickStoryImage(story);

  const label = `${storyLabel({
    title: story.title,
    age,
    counts,
    reporting,
    totalOutlets,
  })}.`;

  return (
    <CardPressable
      accessibilityLabel={trending ? trendingLabel(label) : label}
      accessibilityHint={trending ? TRENDING_HINT : undefined}
      onPress={() => onPress(story)}
      // iOS clears the header's melt; Android's photo meets the bar.
      style={Platform.OS === 'ios' ? styles.clearance : undefined}
    >
      <View testID="hero-photo" style={styles.photo}>
        <StoryImage
          uri={image?.imageUrl}
          recyclingKey={story.id}
          style={StyleSheet.absoluteFill}
        />
        {/* The image's top corner. */}
        <View pointerEvents="box-none" style={styles.corners}>
          <View testID="hero-badge-slot" style={styles.badge}>
            {trending && <TrendingBadge onImage />}
          </View>
        </View>
      </View>

      <View style={styles.text}>
        <Text
          style={[styles.title, titleTracking(-0.48), { color: theme.ink }]}
        >
          {story.title}
        </Text>
        {reading.covered && (
          <View style={styles.bar}>
            <CoverageBar segments={reading.segments} labeled />
          </View>
        )}
        <View style={styles.meta}>
          <Text
            maxFontSizeMultiplier={META_MAX_FONT_SCALE}
            style={[styles.metaText, { color: theme.muted }]}
          >
            Couvert par {mediaCount(reporting)}
          </Text>
          {age !== '' && (
            <Text
              maxFontSizeMultiplier={META_MAX_FONT_SCALE}
              style={[styles.metaText, { color: theme.faint }]}
            >
              publié {age}
            </Text>
          )}
        </View>
      </View>
    </CardPressable>
  );
}

const styles = StyleSheet.create({
  // Under iOS's header melt: the photo full-bleed (no frame, no
  // radius), then the text in the list's gutter.
  clearance: {
    marginTop: FROST_CLEARANCE,
  },
  photo: {
    aspectRatio: HERO_PHOTO_RATIO,
  },
  text: {
    paddingTop: 16,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  // text-[24px] font-bold leading-tight tracking-[-0.02em] (the
  // tracking on iOS only: titleTracking).
  title: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
  },
  // mt-3.
  bar: {
    marginTop: 12,
  },
  // gap-x-3 gap-y-2 text-[13px], mt-3.
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 8,
    marginTop: 12,
  },
  metaText: {
    fontSize: 13,
    lineHeight: 18,
  },
  // 44 pt tall: the credit's touch target.
  corners: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 44,
  },
  // top-2 left-2: the web's inset.
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
  },
});
