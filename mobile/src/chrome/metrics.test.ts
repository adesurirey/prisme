import {
  contentBottomClearance,
  contentTopClearance,
  PILL_SIZE,
  pillsRowTop,
  TITLE_BLOCK_HEIGHT,
  TITLE_LINE_HEIGHT,
} from './metrics';

describe('chrome metrics (issue #203)', () => {
  test('at default text the pills center on the title line', () => {
    const top = pillsRowTop(59);
    expect(top).toBe(59 + 2);
    expect(top + PILL_SIZE / 2).toBe(59 + 6 + TITLE_LINE_HEIGHT / 2);
  });

  test('the pills row follows a taller title line', () => {
    const top = pillsRowTop(59, 54);
    expect(top + PILL_SIZE / 2).toBe(59 + 6 + 54 / 2);
  });

  test('top clearance clears the default block', () => {
    expect(contentTopClearance(59)).toBe(59 + 6 + 56 + 12);
    expect(TITLE_BLOCK_HEIGHT).toBe(56);
  });

  test('top clearance follows the measured block height', () => {
    expect(contentTopClearance(59, 120)).toBe(59 + 6 + 120 + 12);
  });

  test('bottom clearance clears the floating switcher', () => {
    expect(contentBottomClearance(34)).toBe(34 + 72);
  });
});
