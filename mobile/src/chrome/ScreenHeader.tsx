/**
 * The screen chrome (issue #199): the back pill top-left — the
 * native edge-swipe and the Android back already pop the route (5a) —
 * and top-right the mode pill, then the share pill: the mode keeps the
 * position it holds on the home header, and the same global
 * Couverture/Exposition mode rides through `useMode`.
 *
 * The share pill offers the story's public page — the URL the screen
 * builds from the Edition snapshot (the share seam itself lives in
 * share.ts).
 *
 * The icons are lucide-react-native — the unified icon language both
 * platforms share (user decision on #199): typed per-icon components,
 * tinted `theme.ink` like every other surface — no SF Symbols, no
 * fallback glyphs.
 *
 * Android: Material's top app bar — a solid bar (TopBar), a hairline on
 * its edge once the page has scrolled, with bare icon buttons
 * (IconButton) on it,
 * 24dp glyphs.
 */

import {
  ArrowLeft,
  ChevronLeft,
  Share as LucideShare,
  Share2,
} from 'lucide-react-native';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { IconButton } from './IconButton';
import { ModeButton } from './ModeButton';
import {
  HEADER_BUTTON_GAP,
  HEADER_EDGE,
  HEADER_ROW_HEIGHT,
  ICON_SIZE,
  PILL_SIZE,
  pillsRowTop,
  screenBarBottom,
} from './metrics';
import { shareLink } from './share';
import { TopBar } from './TopBar';

function BackIcon() {
  const theme = useTheme();
  // Material's arrow back on Android — the chevron is iOS's idiom;
  // lucide's shared stroke language on both (issue #199).
  if (Platform.OS === 'android') {
    return <ArrowLeft size={ICON_SIZE} strokeWidth={2} color={theme.ink} />;
  }
  // The chevron's path fills only 6×12 of lucide's 24 box, so it needs a
  // bigger size than the share glyph (16×20) to read as the same weight.
  return <ChevronLeft size={28} strokeWidth={2} color={theme.ink} />;
}

function ShareIcon() {
  const theme = useTheme();
  // Material's connected-dots share on Android; lucide's Share is the
  // iOS sheet glyph.
  if (Platform.OS === 'android') {
    return <Share2 size={ICON_SIZE} strokeWidth={2} color={theme.ink} />;
  }
  return <LucideShare size={20} strokeWidth={2} color={theme.ink} />;
}

export function ScreenHeader({
  onBack,
  shareUrl,
  mode = false,
  scrolled = false,
}: {
  onBack: () => void;
  /** The page's public URL; null while nothing resolves — the pill is
   *  disabled (the chrome renders before the data lands). */
  shareUrl: string | null;
  /** The reading-mode pill — the story screen only (issue #199): on
   *  the static pages nothing on screen reads the mode. */
  mode?: boolean;
  /** The page beneath has left its top — Android's bar shows its
   *  hairline. */
  scrolled?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const top = pillsRowTop(insets.top);

  const share = () => {
    if (shareUrl != null) shareLink(shareUrl);
  };

  return (
    <>
      {Platform.OS === 'android' && (
        <TopBar height={screenBarBottom(insets.top)} scrolled={scrolled} />
      )}
      <View
        pointerEvents="box-none"
        style={[styles.edge, styles.leftEdge, { top }]}
      >
        <IconButton
          accessibilityLabel="Retour"
          testID="back-button"
          onPress={onBack}
        >
          <BackIcon />
        </IconButton>
      </View>
      <View
        pointerEvents="box-none"
        style={[styles.edge, styles.rightEdge, { top }]}
      >
        {/* The mode pill rides at its home size — height only, the
            intrinsic width: the square would clip « Couv. » into a
            circle (simulator feedback, issue #199). The story screen
            alone opts in. */}
        {mode && <ModeButton style={styles.pill} />}
        <IconButton
          accessibilityLabel="Partager"
          testID="share-button"
          disabled={shareUrl == null}
          onPress={share}
        >
          <ShareIcon />
        </IconButton>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  edge: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    // The home pills' row: as tall as the pills (issue #203), so
    // Android delivers touches to all of them.
    height: HEADER_ROW_HEIGHT,
  },
  leftEdge: { paddingLeft: HEADER_EDGE },
  rightEdge: {
    justifyContent: 'flex-end',
    paddingRight: HEADER_EDGE,
    gap: HEADER_BUTTON_GAP,
  },
  pill: {
    height: PILL_SIZE,
  },
});
