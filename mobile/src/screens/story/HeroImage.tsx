/**
 * The story page's hero (issue #221, the web's phone layout): the
 * Story's photo full-bleed — no radius, a fixed 16:9 band — with
 * nothing written on it but the Photo credit pill in its bottom-right
 * corner (PhotoCaption, issue #242): a press opens the Article the photo
 * comes from in the in-app browser, as an Article row does.
 * `recyclingKey` is the Story id, and a failing hotlink leaves
 * StoryImage's Prisme mark behind it.
 *
 * Rendered only when the Story has a displayable cover image
 * (storyOverview): without one the page starts at the section and the
 * title, as the web does.
 */

import type { DisplayableImage } from '@prisme/domain';
import { StyleSheet, View } from 'react-native';
import { HERO_PHOTO_RATIO } from '@/cards/metrics';
import { PhotoCaption } from '@/cards/PhotoCaption';
import { StoryImage } from '@/cards/StoryImage';
import { openInBrowser } from '@/chrome/open-in-browser';
import { useTheme } from '@/theme';

export function HeroImage({
  storyId,
  image,
}: {
  storyId: string;
  /** The Story's cover image, as the image rule allows it. */
  image: DisplayableImage;
}) {
  const theme = useTheme();
  return (
    <View testID="story-hero" style={styles.photo}>
      <StoryImage
        image={image}
        recyclingKey={storyId}
        style={StyleSheet.absoluteFill}
      />
      <PhotoCaption
        credit={image.credit}
        onPress={() => void openInBrowser(image.articleUrl, theme)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  photo: {
    aspectRatio: HERO_PHOTO_RATIO,
  },
});
