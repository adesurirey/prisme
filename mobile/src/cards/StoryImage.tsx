/**
 * The Story image (issue #211, ported from the web's StoryImage):
 * hotlinked from the Outlet's feed — never stored by Prisme (ADR-0003);
 * expo-image keeps the device's own disk cache. Which Article supplies
 * it is pickStoryImage's call (@prisme/domain).
 *
 * The fallback is the web's: the Prisme mark on the `line` token, in
 * the faint ink at 45 % — drawn behind the image, so it shows while the
 * hotlink loads, when it fails, and when the Story has no image at all.
 * The mark is a quarter of the frame's height — the web's 14 % of the
 * width on the 16:9 frames both the thumbnail and the hero use.
 *
 * `recyclingKey` is the Story id: a recycled view never flashes the
 * previous Story's picture while the next one loads.
 */

import { Image } from 'expo-image';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { PrismeMark } from '@/chrome/PrismeMark';
import { imageSource } from '@/data/site';
import { useTheme } from '@/theme';

export function StoryImage({
  uri,
  recyclingKey,
  style,
}: {
  /** The hotlink; none draws the fallback alone. */
  uri?: string;
  recyclingKey: string;
  /** The frame: size and corner radius. */
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.frame, { backgroundColor: theme.line }, style]}>
      <View
        style={styles.fallback}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <PrismeMark color={theme.faint} style={styles.mark} />
      </View>
      {uri != null && (
        <Image
          source={imageSource(uri)}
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
