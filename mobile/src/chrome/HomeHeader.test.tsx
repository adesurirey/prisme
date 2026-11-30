import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ModeProvider } from '@/mode/mode';

import { HomeHeader } from './HomeHeader';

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
  } = {},
) {
  return render(
    <ModeProvider>
      <SafeAreaProvider initialMetrics={INSETS}>
        <HomeHeader
          stamp={props.stamp}
          onOpenMenu={props.onOpenMenu}
          onBlockHeight={props.onBlockHeight}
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
});
