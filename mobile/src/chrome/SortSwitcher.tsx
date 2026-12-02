/**
 * The bottom sort switcher (issue #197) — chrome, like the pills: it
 * floats over the list, pinned above the bottom safe area by its
 * parent (the Home overlay), with no background of its own on iOS —
 * iOS 26 glasses the real UISegmentedControl automatically, and
 * wrapping it in a GlassView double-glasses it. Android gets a simple
 * custom control — three pressables and a selected pill, no JS fake
 * of the iOS look — on a solid surface with a hairline (translucent
 * tracks read as broken once the list prints through) and the
 * selected segment a filled ink pill with canvas text, the filled
 * selection Android 16 itself uses. The labels come straight from
 * SORTS (issue #195);
 * taps report the segment's index and the Home owns the sort state.
 */

import type { SegmentedControlProps } from '@react-native-segmented-control/segmented-control';
import SegmentedControlPkg from '@react-native-segmented-control/segmented-control';
import { BlurView } from 'expo-blur';
import type { ComponentType } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';

import { SORTS } from '@/sorts';
import { useRipple, useTheme } from '@/theme';

import { CHROME_MAX_FONT_SCALE, PILL_SIZE } from './metrics';

// The lib declares its class through a NativeMethods mixin that TS 6's
// JSX element typing rejects; the runtime value is the real
// native-wrapped component — only the declaration needs the cast.
const SegmentedControl =
  SegmentedControlPkg as ComponentType<SegmentedControlProps>;

export function SortSwitcher({
  index,
  onSwitch,
}: {
  index: number;
  onSwitch: (index: number) => void;
}) {
  const theme = useTheme();
  const ripple = useRipple();
  const scheme = useColorScheme();

  if (Platform.OS === 'ios') {
    return (
      <View style={styles.shell}>
        <BlurView
          intensity={25}
          tint="systemChromeMaterial"
          pointerEvents="none"
          style={styles.material}
        />
        <SegmentedControl
          testID="sort-switcher"
          values={SORTS.map((sort) => sort.label)}
          selectedIndex={index}
          style={styles.control}
          // The control's own track background paints over our blur
          // material (an inner capsule edge, visible in dark) — the
          // material is the track.
          backgroundColor="transparent"
          // Same size as the header pills (GlassPillText); regular
          // weight, like Photos' labels. Colors stay native.
          fontStyle={{ fontSize: 17 }}
          activeFontStyle={{ fontSize: 17 }}
          tintColor={
            scheme === 'dark'
              ? 'rgba(255, 255, 255, 0.2)'
              : 'rgba(118, 118, 128, 0.25)'
          }
          onChange={(event) => onSwitch(event.nativeEvent.selectedSegmentIndex)}
        />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.androidRow,
        { backgroundColor: theme.surface, borderColor: theme.line },
      ]}
    >
      {SORTS.map((sort, segment) => (
        <Pressable
          key={sort.key}
          testID={`sort-segment-${segment}`}
          accessibilityRole="button"
          accessibilityState={{ selected: segment === index }}
          onPress={() => onSwitch(segment)}
          android_ripple={ripple}
          style={[
            styles.androidSegment,
            // The selected pill is filled ink with canvas text — the
            // Material filled-selection step; a raised surface read as
            // nowhere against the same-white track (review P1).
            segment === index && { backgroundColor: theme.ink },
          ]}
        >
          <Text
            // The track's height is fixed: the label grows with the
            // system text size up to the cap, then stops (issue #203).
            // The iOS control draws a fixed 17pt font and doesn't scale.
            maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
            style={{
              // Same size as the header pills (GlassPillText), regular
              // weight like Photos' labels.
              color: segment === index ? theme.canvas : theme.muted,
              fontSize: 17,
            }}
          >
            {sort.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // The capsule shell clips the material to the control's shape and
  // carries the Photos-proportion vertical padding — the frosted
  // track runs taller than the control, pill floating inside it.
  shell: {
    borderRadius: 999,
    paddingHorizontal: 0,
    overflow: 'hidden',
  },
  material: {
    ...StyleSheet.absoluteFill,
  },
  // Same height as the header pills. The frame is respected
  // exactly by iOS 26's glass control (measured on the simulator);
  // its selected pill is inset ~2pt inside the track — native
  // behavior, same as Photos.
  control: {
    width: 250,
    height: PILL_SIZE,
  },
  androidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: PILL_SIZE,
    gap: 6,
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    // The segments' background ripple square-corners at the track's
    // ends — the track itself clips them to the pill shape.
    overflow: 'hidden',
  },
  androidSegment: {
    justifyContent: 'center',
    paddingHorizontal: 20,
    height: 36,
    borderRadius: 999,
  },
});
