/**
 * The hero (issue #212, ported from the web's StoryHero): the first
 * Story of a sort's list, rendered big — the tutorial card. It is where
 * a first-time reader learns the leanings in full words (« Gauche
 * 67 % » on the bar), which is why the list cards can keep the initials.
 *
 * Like the web's, the photo is the backdrop of the whole card, full
 * width, fading into the canvas. It starts below the header's melt (a
 * photo edge inside it reads as a blur). The Section, the title (24 pt
 * bold, wraps, never truncates, scales with Dynamic Type uncapped), the
 * full-width coverage bar and the « Couvert par N médias · publié il y
 * a … » line sit on that fade at the bottom, always over the image, in
 * the list's text gutter. The card is the same height on every sort
 * (HERO_HEIGHT of the screen, at least HERO_MIN_HEIGHT), so a swipe
 * never shifts it; an extreme title grows it rather than truncate.
 * The ⓘ photo credit and the « Faits nouveaux » slot (filled by #210)
 * ride the image's top corners.
 *
 * The whole hero is one button. Its press is an App Store Today-style
 * scale — ~0.97 on press-in, a spring back on release, on the UI thread
 * — off under Reduce Motion. No haptics, no background highlight (it
 * could not show over the image); Android also draws the cards' ripple
 * over the image (CardPressable).
 */

import {
  coverageCounts,
  exposureShares,
  formatStoryAgeLong,
  foundingInstant,
  type Outlet,
  pickStoryImage,
  reportingOutletIds,
  SECTION_LABELS,
  type Story,
} from '@prisme/domain';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { FROST_CLEARANCE } from '@/chrome/metrics';
import { useMode } from '@/mode/mode';
import { useTheme } from '@/theme';

import { CardPressable } from './CardPressable';
import { CoverageBar } from './CoverageBar';
import { mediaCount } from './CoverageMeta';
import { coverageReading } from './coverage-reading';
import { ImageCredit } from './ImageCredit';
import {
  HERO_HEIGHT,
  HERO_MIN_HEIGHT,
  HERO_MIN_PHOTO,
  META_MAX_FONT_SCALE,
} from './metrics';
import { StoryImage } from './StoryImage';
import { storyLabel } from './spoken';

/** The hero's press: the scale it settles at under a finger, and the
 *  spring in and out. */
const PRESSED_SCALE = 0.97;
const PRESS_SPRING = { damping: 22, stiffness: 320, mass: 0.6 };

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
  badge,
}: {
  story: Story;
  outletsById: Map<string, Outlet>;
  /** Outlets in the config — the « sur N » of the spoken coverage. */
  totalOutlets: number;
  /** Stable across renders: it gets the Story. */
  onPress: (story: Story) => void;
  /** The « Faits nouveaux » slot, top-left of the image — filled by
   *  #210; empty, it takes no room. */
  badge?: ReactNode;
}) {
  const theme = useTheme();
  const { mode } = useMode();
  const { height: windowHeight } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const counts = coverageCounts(story.articles, outletsById);
  const reading = coverageReading(
    counts,
    exposureShares(story.articles, outletsById),
    mode,
  );
  const reporting = reportingOutletIds(story.articles).size;
  const age = formatStoryAgeLong(foundingInstant(story));
  const image = pickStoryImage(story);
  const imageOutlet = image && outletsById.get(image.outletId);

  // The web's gradient (from-canvas/20 via-canvas/75 to-canvas): the
  // canvas at 20 % on top, 75 % at mid-card, opaque at the bottom.
  const solid = theme.canvas;
  const top = `${solid}33`;
  const veil = `${solid}BF`;

  return (
    <Animated.View style={[styles.frame, pressStyle]}>
      <CardPressable
        accessibilityLabel={`${storyLabel({
          title: story.title,
          age,
          counts,
          reporting,
          totalOutlets,
        })}.`}
        onPress={() => onPress(story)}
        style={[
          styles.card,
          { minHeight: Math.max(windowHeight * HERO_HEIGHT, HERO_MIN_HEIGHT) },
        ]}
        onPressIn={() => {
          if (!reducedMotion) {
            scale.value = withSpring(PRESSED_SCALE, PRESS_SPRING);
          }
        }}
        onPressOut={() => {
          if (!reducedMotion) scale.value = withSpring(1, PRESS_SPRING);
        }}
      >
        <View style={StyleSheet.absoluteFill}>
          <StoryImage
            uri={image?.imageUrl}
            recyclingKey={story.id}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={[top, veil, solid]}
            locations={[0, 0.5, 1]}
            style={StyleSheet.absoluteFill}
          />
        </View>

        <View style={styles.text}>
          {story.section != null && (
            <Text
              maxFontSizeMultiplier={META_MAX_FONT_SCALE}
              style={[styles.section, { color: theme.muted }]}
            >
              {SECTION_LABELS[story.section]}
            </Text>
          )}
          <Text style={[styles.title, { color: theme.ink }]}>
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

        {/* The image's top corners. A box-none row: the ⓘ's 44 pt hit area
            must sit inside a parent that spans the width (Android delivers
            no touch outside its parent). Nested in the hero's pressable,
            the credit is the deeper responder: toggling it never opens the
            Story. */}
        <View pointerEvents="box-none" style={styles.corners}>
          <View testID="hero-badge-slot" style={styles.badge}>
            {badge}
          </View>
          {imageOutlet != null && <ImageCredit name={imageOutlet.name} />}
        </View>
      </CardPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Full width, square, and under the header's melt.
  frame: {
    marginTop: FROST_CLEARANCE,
  },
  // The text rides the bottom: a taller card shows more photo above it.
  card: {
    justifyContent: 'flex-end',
  },
  text: {
    paddingTop: HERO_MIN_PHOTO,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  // text-[11px] uppercase tracking-[0.08em].
  section: {
    marginBottom: 8,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.88,
    textTransform: 'uppercase',
  },
  // text-[24px] font-bold leading-tight tracking-[-0.02em].
  title: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    letterSpacing: -0.48,
  },
  // mt-4.
  bar: {
    marginTop: 16,
  },
  // gap-x-3 gap-y-2 text-[13px], mt-3.5.
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 8,
    marginTop: 14,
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
