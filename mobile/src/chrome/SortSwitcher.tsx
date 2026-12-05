/**
 * The bottom sort switcher (issue #197) — iOS's: chrome, like the
 * pills, floating over the list, pinned above the bottom safe area by
 * its parent (the Home overlay), with no background of its own — iOS 26
 * glasses the real UISegmentedControl automatically, and wrapping it in
 * a GlassView double-glasses it. Android's sorts are Material tabs in
 * the header (SortTabs). The labels come straight from SORTS (issue
 * #195); taps report the segment's index and the Home owns the sort
 * state.
 */

import type { SegmentedControlProps } from '@react-native-segmented-control/segmented-control';
import SegmentedControlPkg from '@react-native-segmented-control/segmented-control';
import { BlurView } from 'expo-blur';
import type { ComponentType } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';

import { SORTS } from '@/sorts';

import { PILL_SIZE } from './metrics';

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
  const scheme = useColorScheme();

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
});
