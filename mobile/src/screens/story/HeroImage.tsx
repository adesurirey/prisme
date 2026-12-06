/**
 * The story page's hero (issue #221, the web's phone layout): the
 * Story's photo full-bleed — no radius, a fixed 16:9 band — with
 * nothing written on it but the credit's ⓘ in its top-right corner
 * (ImageCredit, issue #211). `recyclingKey` is the Story id, and a
 * failing hotlink leaves StoryImage's Prisme mark behind it.
 *
 * Rendered only when the Story has an image: without one the page
 * starts at the section and the title, as the web does.
 */

import { StyleSheet, View } from 'react-native';
import { ImageCredit } from '@/cards/ImageCredit';
import { HERO_PHOTO_RATIO } from '@/cards/metrics';
import { StoryImage } from '@/cards/StoryImage';

export function HeroImage({
  storyId,
  uri,
  creditName,
}: {
  storyId: string;
  uri: string;
  /** The Outlet that supplied the photo; unknown, no credit. */
  creditName?: string;
}) {
  return (
    <View testID="story-hero" style={styles.photo}>
      <StoryImage
        uri={uri}
        recyclingKey={storyId}
        style={StyleSheet.absoluteFill}
      />
      {creditName != null && <ImageCredit name={creditName} />}
    </View>
  );
}

const styles = StyleSheet.create({
  photo: {
    aspectRatio: HERO_PHOTO_RATIO,
  },
});
