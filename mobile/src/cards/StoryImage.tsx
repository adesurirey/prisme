/**
 * The Story image (issue #211, ported from the web's StoryImage):
 * hotlinked from the Outlet's feed — never stored by Prisme (ADR-0003);
 * expo-image keeps the device's own disk cache. It draws only what the
 * image rule allows (displayableImage, or a Story's cover through
 * storyOverview — @prisme/domain); nothing displayable draws the
 * fallback alone.
 *
 * The fallback is the web's: the Prisme mark on the `line` token, in
 * the faint ink at 45 % — drawn behind the image, so it shows while the
 * hotlink loads, when it fails, and when nothing is displayable.
 * The mark is a quarter of the frame's height — the web's 14 % of the
 * width on the 16:9 frames both the thumbnail and the hero use.
 *
 * `recyclingKey` is the Story id: a recycled view never flashes the
 * previous Story's picture while the next one loads.
 */

import type { DisplayableImage } from '@prisme/domain';
import { Image } from 'expo-image';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { PrismeMark } from '@/chrome/PrismeMark';
import { imageSource } from '@/data/site';
import { useTheme } from '@/theme';

export function StoryImage({
  image,
  recyclingKey,
  style,
}: {
  /** The image rule's answer; none draws the fallback alone. */
  image?: DisplayableImage;
  recyclingKey: string;
  /** The frame: size and corner radius. */
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.frame, { backgroundColor: theme.line }, style]}>
      <View
        style={styles.fallback}
        testID="image-fallback"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <PrismeMark color={theme.faint} style={styles.mark} />
      </View>
      {image != null && (
        <Image
          source={imageSource(image.url)}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="disk"
          transition={150}
          recyclingKey={recyclingKey}
          accessible={false}
          testID="story-image"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
  },
  fallback: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: {
    height: '25%',
    opacity: 0.45,
  },
});
