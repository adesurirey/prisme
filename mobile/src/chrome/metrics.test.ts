import { Platform } from 'react-native';

import {
  collapsedHomeBarBottom,
  contentBottomClearance,
  contentTopClearance,
  HEADER_ROW_HEIGHT,
  headerClearance,
  homeBarBottom,
  homeContentBottom,
  homeContentTop,
  pillsRowTop,
  SORT_TABS_HEIGHT,
  screenBarBottom,
  screenTitleGap,
  screenTitleTop,
  TITLE_BLOCK_HEIGHT,
  TITLE_LINE_HEIGHT,
} from './metrics';

describe('chrome metrics (issue #203)', () => {
  test('at default text the pills center on the title line', () => {
    const top = pillsRowTop(59);
    expect(top).toBe(59 - 6);
    expect(top + HEADER_ROW_HEIGHT / 2).toBe(59 + 0 + TITLE_LINE_HEIGHT / 2);
  });

  test('the pills row follows a taller title line', () => {
    const top = pillsRowTop(59, 54);
    expect(top + HEADER_ROW_HEIGHT / 2).toBe(59 + 0 + 54 / 2);
  });

  test('top clearance clears the default block', () => {
    expect(contentTopClearance(59)).toBe(59 + 0 + 50 + 12);
    expect(TITLE_BLOCK_HEIGHT).toBe(50);
  });

  test('top clearance follows the measured block height', () => {
    expect(contentTopClearance(59, 120)).toBe(59 + 0 + 120 + 12);
  });

  test('bottom clearance clears the floating switcher', () => {
    expect(contentBottomClearance(34)).toBe(34 + 72);
  });

  test("the screen bar ends a little below its buttons (Android's bar)", () => {
    expect(screenBarBottom(59)).toBe(pillsRowTop(59) + HEADER_ROW_HEIGHT + 8);
  });

  test("Android's home bar ends at the sort tabs — rest and collapsed", () => {
    expect(homeBarBottom(59)).toBe(59 + 0 + 50 + SORT_TABS_HEIGHT);
    expect(homeBarBottom(59, 120)).toBe(59 + 0 + 120 + SORT_TABS_HEIGHT);
    // Collapsed: the stamp gone, the tabs right under the title line.
    expect(collapsedHomeBarBottom(59)).toBe(
      59 + 0 + TITLE_LINE_HEIGHT + SORT_TABS_HEIGHT,
    );
    expect(collapsedHomeBarBottom(59, 54)).toBe(59 + 0 + 54 + SORT_TABS_HEIGHT);
  });

  test('the home lists clear the header: iOS its block, Android its bar and tabs', () => {
    expect(homeContentTop(59)).toBe(contentTopClearance(59));
    expect(homeContentBottom(34)).toBe(contentBottomClearance(34));

    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      // Right at the tabs' divider — no gap.
      expect(homeContentTop(59, 120)).toBe(homeBarBottom(59, 120));
      // No floating switcher to clear — the breathing gap only.
      expect(homeContentBottom(34)).toBe(34 + 16);
    } finally {
      os.restore();
    }
  });

  test("a pushed screen's title: iOS's clears the pills, Android's breathes under the bar edge", () => {
    // iOS: a plain title sits right at the content clearance; under a
    // photo it breathes (the web's pt-4).
    expect(screenTitleGap(false)).toBe(0);
    expect(screenTitleGap(true)).toBe(16);
    expect(screenTitleTop(59)).toBe(59 + 0 + 50 + 12);

    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      // The bar's edge leaves a plain title no room of its own.
      expect(screenTitleGap(false)).toBe(16);
      expect(screenTitleGap(true)).toBe(16);
      expect(screenTitleTop(59)).toBe(screenBarBottom(59) + 16);
    } finally {
      os.restore();
    }
  });

  test('the header clearance: an inset on iOS (the spinner clears the header), padding on Android', () => {
    expect(headerClearance(121)).toEqual({
      scrollProps: {
        contentInset: { top: 121 },
        contentOffset: { x: 0, y: -121 },
      },
      paddingTop: 0,
      restOffset: -121,
    });

    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      expect(headerClearance(121)).toEqual({
        scrollProps: {},
        paddingTop: 121,
        restOffset: 0,
      });
    } finally {
      os.restore();
    }
  });
});
