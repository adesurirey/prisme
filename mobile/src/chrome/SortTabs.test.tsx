import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { SORTS } from '@/sorts';

import { INDICATOR_OVERHANG, SortTabs } from './SortTabs';

// The indicator is Reanimated; Jest gets its mock, which settles
// animated styles at their values.
jest.mock(
  'react-native-reanimated',
  () => require('@/test/reanimated-mock').reanimatedMock,
);

async function renderTabs(
  props: { index?: number; position?: number; onSelect?: jest.Mock } = {},
) {
  const onSelect = props.onSelect ?? jest.fn();
  await render(
    <SortTabs
      index={props.index ?? 1}
      position={{ value: props.position ?? props.index ?? 1 } as never}
      onSelect={onSelect}
    />,
  );
  return { onSelect };
}

/** Lays the three tabs out in a 360-wide row, 120 each, with labels of
 *  the given widths — what the native layout reports. */
async function layOut(labelWidths: number[]) {
  for (const [tab, width] of labelWidths.entries()) {
    await fireEvent(screen.getByTestId(`sort-tab-${tab}`), 'layout', {
      nativeEvent: { layout: { x: tab * 120, y: 0, width: 120, height: 48 } },
    });
    await fireEvent(screen.getByText(SORTS[tab].label), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width, height: 22 } },
    });
  }
}

const indicator = () =>
  StyleSheet.flatten(screen.getByTestId('sort-tabs-indicator').props.style);

describe('SortTabs (Android)', () => {
  test('three tabs in SORTS order, the landed one selected', async () => {
    await renderTabs({ index: 1 });

    expect(
      screen.getAllByRole('tab').map((tab) => tab.props.accessibilityState),
    ).toEqual([{ selected: false }, { selected: true }, { selected: false }]);
    expect(screen.getByText('Brûlant')).toBeTruthy();
  });

  test('three fixed tabs sharing the width, labels centered', async () => {
    await renderTabs();

    for (const tab of [0, 1, 2]) {
      const style = StyleSheet.flatten(
        screen.getByTestId(`sort-tab-${tab}`).props.style,
      );
      expect(style).toMatchObject({ flex: 1, alignItems: 'center' });
    }
  });

  test('a tap reports the tab index', async () => {
    const { onSelect } = await renderTabs();

    await fireEvent.press(screen.getByTestId('sort-tab-0'));
    expect(onSelect).toHaveBeenCalledWith(0);
  });

  test('the indicator hides until the tabs are measured', async () => {
    await renderTabs();

    expect(indicator().opacity).toBe(0);
  });

  test('the indicator sits under the landed label, past both sides', async () => {
    await renderTabs({ index: 1 });
    await layOut([30, 60, 40]);

    expect(indicator().opacity).toBe(1);
    // The label plus the overhang on each side, centered in the middle
    // tab: 120 + (120 - 92) / 2.
    expect(INDICATOR_OVERHANG).toBe(16);
    expect(indicator().width).toBe(60 + 2 * 16);
    expect(indicator().transform).toEqual([{ translateX: 134 }]);
  });

  test('mid-swipe, the indicator rides between two labels', async () => {
    await renderTabs({ index: 1, position: 1.5 });
    await layOut([30, 60, 40]);

    // Halfway from Brûlant (x 134, w 92) to Tout (x 264, w 72).
    expect(indicator().width).toBe(82);
    expect(indicator().transform).toEqual([{ translateX: 199 }]);
  });

  test('the edge tabs keep their indicator off the screen edges', async () => {
    await renderTabs({ index: 0, position: 0 });
    await layOut([30, 60, 40]);

    // « Top »: 120 wide tab, 62 wide bar, 29 clear of the edge.
    expect(indicator().transform).toEqual([{ translateX: 29 }]);
  });
});
