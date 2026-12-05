import { light } from '@prisme/tokens';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ModeProvider } from '@/mode/mode';

import { HomeHeader } from './HomeHeader';
import { collapsedHomeBarBottom, homeBarBottom } from './metrics';

// The native sheet never loads in Jest (issue #196) — HomeHeader pulls
// ModeButton, which imports the ESM-only native module.
jest.mock('@lodev09/react-native-true-sheet', () => ({
  TrueSheet: require('@/chrome/true-sheet.mock').MockTrueSheet,
}));

// The flip animation is Reanimated; Jest gets its mock (issue #196).
jest.mock(
  'react-native-reanimated',
  () => require('@/test/reanimated-mock').reanimatedMock,
);

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
}));

// Deterministic insets — the pills row hangs below the top inset.
const INSETS = {
  insets: { top: 59, bottom: 34, left: 0, right: 0 },
  frame: { x: 0, y: 0, width: 393, height: 852 },
};

function renderHeader(
  props: {
    stamp?: string;
    onOpenMenu?: () => void;
    onBlockHeight?: (height: number) => void;
    blockHeight?: number;
    scrolled?: boolean;
    onSort?: (index: number) => void;
  } = {},
) {
  return render(
    <ModeProvider>
      <SafeAreaProvider initialMetrics={INSETS}>
        <HomeHeader
          stamp={props.stamp}
          onOpenMenu={props.onOpenMenu}
          onBlockHeight={props.onBlockHeight}
          blockHeight={props.blockHeight}
          scrolled={props.scrolled}
          sort={{
            index: 1,
            position: { value: 1 } as never,
            onSelect: props.onSort ?? (() => undefined),
          }}
        />
      </SafeAreaProvider>
    </ModeProvider>,
  );
}

describe('HomeHeader (issue #196, amended)', () => {
  test('carries the fixed « À la une » title and the stamp', async () => {
    await renderHeader({ stamp: 'Dernier point à 14h' });

    // The title block moved in from the scroll content (amending #196):
    // fixed chrome over the frost, not list content anymore.
    expect(screen.getByText('À la une')).toBeTruthy();
    expect(screen.getByText('Dernier point à 14h')).toBeTruthy();
  });

  test('the stamp: ink and semibold on iOS, muted metadata on Android', async () => {
    const stampStyle = () =>
      StyleSheet.flatten(screen.getByText('Dernier point à 14h').props.style);

    await renderHeader({ stamp: 'Dernier point à 14h' });
    expect(stampStyle()).toMatchObject({ color: light.ink, fontWeight: '600' });

    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      await renderHeader({ stamp: 'Dernier point à 14h' });
      // Like the cards' « Couvert par … » line, under the tabs' voice.
      expect(stampStyle()).toMatchObject({
        color: light.muted,
        fontWeight: '400',
      });
    } finally {
      os.restore();
    }
  });

  test('renders no stamp line when the caller has none', async () => {
    await renderHeader();

    expect(screen.getByText('À la une')).toBeTruthy();
    expect(screen.queryByText(/Dernier point/)).toBeNull();
  });

  test('the mode pill sits in the overlay', async () => {
    await renderHeader();

    expect(screen.getByTestId('mode-button')).toBeTruthy();
  });

  test('the burger pill opens the tile (#198)', async () => {
    const onOpenMenu = jest.fn();
    await renderHeader({ onOpenMenu });

    const burger = screen.getByTestId('burger-button');
    expect(burger.props.accessibilityState?.disabled).toBe(false);
    await fireEvent.press(burger);
    expect(onOpenMenu).toHaveBeenCalledTimes(1);
  });

  test('the pills row is as tall as the pills (Android hit areas, #203)', async () => {
    await renderHeader();

    // The row is the pills' own height, centered on the default title
    // line.
    expect(
      StyleSheet.flatten(screen.getByTestId('pills-row').props.style).top,
    ).toBe(59 - 6);
    expect(
      StyleSheet.flatten(screen.getByTestId('pills').props.style).height,
    ).toBe(44);
  });

  test('reports the measured title block, and the pills follow the title line (#203)', async () => {
    const onBlockHeight = jest.fn();
    await renderHeader({ stamp: 'Dernier point à 14h', onBlockHeight });

    // Largest text size: the title line and the block both outgrow
    // their defaults.
    await fireEvent(screen.getByText('À la une'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 54 } },
    });
    await fireEvent(screen.getByTestId('title-block'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 140 } },
    });

    expect(onBlockHeight).toHaveBeenLastCalledWith(140);
    const row = screen.getByTestId('pills-row');
    expect(StyleSheet.flatten(row.props.style).top).toBe(
      59 + 0 + (54 - 44) / 2,
    );
  });

  test('iOS keeps the frost — no Material top bar', async () => {
    await renderHeader();

    expect(screen.queryByTestId('top-bar')).toBeNull();
  });

  test('Android: a solid top bar ending at the sort tabs', async () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      await renderHeader({ blockHeight: 120 });

      // The canvas bar replaces the frost and its melt: straight edge,
      // at the tabs' divider under the measured block.
      const bar = StyleSheet.flatten(screen.getByTestId('top-bar').props.style);
      expect(bar.height).toBe(homeBarBottom(59, 120));
      expect(bar.backgroundColor).toBe('#fcfcfc');
    } finally {
      os.restore();
    }
  });

  describe('Android collapse on scroll', () => {
    let os: jest.ReplaceProperty<typeof Platform.OS>;
    beforeEach(() => {
      os = jest.replaceProperty(Platform, 'OS', 'android');
    });
    afterEach(() => os.restore());

    // Hidden elements included: the collapsed stamp is hidden from
    // accessibility on purpose, and still read here.
    const node = (testID: string) =>
      screen.getByTestId(testID, { includeHiddenElements: true });
    const style = (testID: string) =>
      StyleSheet.flatten(node(testID).props.style);

    test('at rest: the full bar, no hairline, the stamp shown', async () => {
      await renderHeader({ stamp: 'Dernier point à 14h' });

      expect(style('top-bar')).toMatchObject({
        height: homeBarBottom(59),
        backgroundColor: light.canvas,
      });
      expect(style('top-bar-hairline').opacity).toBe(0);
      expect(style('stamp').opacity).toBe(1);
    });

    test('scrolled: the bar collapses, its hairline shows, the stamp leaves', async () => {
      await renderHeader({ stamp: 'Dernier point à 14h', scrolled: true });

      expect(style('top-bar')).toMatchObject({
        height: collapsedHomeBarBottom(59),
        // No scrolled tone: a soft hairline is the edge.
        backgroundColor: light.canvas,
      });
      expect(style('top-bar-hairline')).toMatchObject({
        height: StyleSheet.hairlineWidth,
        backgroundColor: light.lineStrong,
        opacity: 0.6,
      });
      expect(style('stamp').opacity).toBe(0);
      // Gone for TalkBack too, not just faded.
      expect(node('stamp').props.importantForAccessibility).toBe(
        'no-hide-descendants',
      );
      expect(screen.queryByText('Dernier point à 14h')).toBeNull();
    });

    test('the collapsed bar follows a taller title line', async () => {
      await renderHeader({ stamp: 'Dernier point à 14h', scrolled: true });

      await fireEvent(screen.getByText('À la une'), 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: 200, height: 54 } },
      });
      expect(style('top-bar').height).toBe(collapsedHomeBarBottom(59, 54));
    });
  });

  test('iOS keeps the stamp when scrolled — no collapse', async () => {
    await renderHeader({ stamp: 'Dernier point à 14h', scrolled: true });

    expect(
      StyleSheet.flatten(screen.getByTestId('stamp').props.style).opacity,
    ).toBe(1);
  });

  test('iOS has no tabs in the header — its switcher floats below', async () => {
    await renderHeader();

    expect(screen.queryByTestId('sort-tab-0')).toBeNull();
  });

  describe('Android sort tabs', () => {
    let os: jest.ReplaceProperty<typeof Platform.OS>;
    beforeEach(() => {
      os = jest.replaceProperty(Platform, 'OS', 'android');
    });
    afterEach(() => os.restore());

    test('ride under the title, the landed sort selected, a tap reported', async () => {
      const onSort = jest.fn();
      await renderHeader({ onSort });

      expect(screen.getByTestId('sort-tab-1').props.accessibilityState).toEqual(
        { selected: true },
      );
      await fireEvent.press(screen.getByTestId('sort-tab-2'));
      expect(onSort).toHaveBeenCalledWith(2);
    });

    test('slide up under the title line on the collapse', async () => {
      await renderHeader({ stamp: 'Dernier point à 14h', scrolled: true });

      // The stamp's room: the default block minus the title line.
      let node = screen.getByTestId('sort-tab-0');
      while (
        node.parent &&
        StyleSheet.flatten(node.props.style)?.transform == null
      ) {
        node = node.parent as never;
      }
      expect(StyleSheet.flatten(node.props.style).transform).toEqual([
        { translateY: 32 - 50 },
      ]);
    });
  });
});
