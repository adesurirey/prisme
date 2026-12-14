/**
 * The story page's hero (issue #221, the web's phone layout): the
 * Story's photo full-bleed — no radius, a fixed 16:9 band — with
 * nothing written on it but the credit's ⓘ in its top-right corner
 * (ImageCredit, issue #211), carrying the image's Photo credit line.
 * `recyclingKey` is the Story id, and a failing hotlink leaves
 * StoryImage's Prisme mark behind it.
 *
 * Rendered only when the Story has a displayable cover image
 * (storyOverview): without one the page starts at the section and the
 * title, as the web does.
 */

import type { DisplayableImage } from '@prisme/domain';
import { StyleSheet, View } from 'react-native';
import { ImageCredit } from '@/cards/ImageCredit';
import { HERO_PHOTO_RATIO } from '@/cards/metrics';
import { StoryImage } from '@/cards/StoryImage';

export function HeroImage({
  storyId,
  image,
}: {
  storyId: string;
  /** The Story's cover image, as the image rule allows it. */
  image: DisplayableImage;
}) {
  return (
    <View testID="story-hero" style={styles.photo}>
      <StoryImage
        image={image}
        recyclingKey={storyId}
        style={StyleSheet.absoluteFill}
      />
      <ImageCredit credit={image.credit} />
    </View>
  );
}

const styles = StyleSheet.create({
  photo: {
    aspectRatio: HERO_PHOTO_RATIO,
  },
});
