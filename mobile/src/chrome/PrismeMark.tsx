/**
 * The Prisme mark — the P at the wordmark's angle (docs/research/logo),
 * ported from the web's prisme-mark.svg: the wordmark's first glyph,
 * the same path, its own viewBox. Monochrome: tinted by the caller.
 */

import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const MARK_PATH =
  'M1303.1 -882.2Q1344.2 -751.3 1298.2 -655.5Q1252.2 -559.7 1119.5 -507.1Q986.8 -454.5 792.4 -454.5Q670.4 -454.5 573.2 -479.1Q476.1 -503.8 398.9 -547.9L397.8 -652.9Q439.3 -627 480.2 -610.1Q521.1 -593.3 565.1 -585.1Q609 -576.9 658.3 -576.9Q743.1 -576.9 805.5 -612.3Q867.9 -647.6 895.4 -718.1Q923 -788.6 906.7 -891.9Q889.6 -1011.6 830.4 -1098.7Q771.2 -1185.8 673.6 -1233.3Q576 -1280.8 452.8 -1280.8H389.9L619.7 -192.4Q626.2 -168.9 644.6 -152.6Q662.9 -136.4 696 -131.2L789.4 -118.6Q826.7 -112.9 848.9 -98.3Q871 -83.6 884.3 -56.3Q897.3 -30.7 881.9 -15.3Q866.5 0 817.3 0H171.2Q133.3 0 112.9 -15.3Q92.6 -30.7 88.8 -56.3Q82.2 -101.4 126.4 -117.8L172.7 -131.2Q196.9 -139.7 207.3 -154.3Q217.7 -168.9 214.2 -192.3L-93 -1207.5Q-109.4 -1231.1 -139.4 -1245.7Q-169.5 -1260.3 -216.1 -1268.8L-305.8 -1282.2Q-400.1 -1298.6 -445.6 -1343.7Q-473.8 -1370.3 -457.6 -1385.2Q-441.4 -1400 -374.5 -1400H416.7Q694.1 -1400 877.4 -1333.4Q1060.8 -1266.8 1164.4 -1149.8Q1268 -1032.9 1303.1 -882.2Z';

/** The mark's width over its height (viewBox 1786 × 1400). */
export const PRISME_MARK_RATIO = 1786 / 1400;

/** Sized by the caller's style (height, or width), the ratio fills in
 *  the other side. */
export function PrismeMark({
  color,
  style,
}: {
  color: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Svg
      viewBox="-463.5 -1400 1786 1400"
      style={[{ aspectRatio: PRISME_MARK_RATIO }, style]}
    >
      <Path d={MARK_PATH} fill={color} />
    </Svg>
  );
}
