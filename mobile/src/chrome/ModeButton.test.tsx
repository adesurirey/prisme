import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { MODE_STORAGE_KEY, ModeProvider } from '@/mode/mode';

import { ModeButton } from './ModeButton';
import { mockTrueSheetMethods } from './true-sheet.mock';

// The native sheet never loads in Jest: the mock renders its children in
// a plain View and records present/dismiss (issue #196).
jest.mock('@lodev09/react-native-true-sheet', () => ({
  TrueSheet: require('@/chrome/true-sheet.mock').MockTrueSheet,
}));

// The haptic is native; the test asserts the call, not the vibration.
// The flip animation is Reanimated; Jest gets its mock (issue #196).
jest.mock(
  'react-native-reanimated',
  () => require('@/test/reanimated-mock').reanimatedMock,
);

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
}));

import * as Haptics from 'expo-haptics';

/** A plain-object stand-in for AsyncStorage the provider can be given. */
function memoryStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  const writes: Array<[string, string]> = [];
  return {
    getItem: (key: string) => Promise.resolve(store.get(key) ?? null),
    setItem: (key: string, value: string) => {
      writes.push([key, value]);
      store.set(key, value);
      return Promise.resolve();
    },
    writes,
  };
}

function renderButton(storage = memoryStorage()) {
  // RTL v14's render is async — the returned promise must be awaited
  // before any screen query.
  return render(
    <ModeProvider storage={storage}>
      <ModeButton />
    </ModeProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('ModeButton (issue #196)', () => {
  test('the pill reads the current mode as « Couv. »', async () => {
    await renderButton();

    expect(screen.getByText('Couv.')).toBeTruthy();
    await waitFor(() =>
      expect(mockTrueSheetMethods.present).not.toHaveBeenCalled(),
    );
  });

  test('a persisted Exposition reads « Expo. »', async () => {
    await renderButton(memoryStorage({ [MODE_STORAGE_KEY]: 'exposure' }));

    expect(await screen.findByText('Expo.')).toBeTruthy();
  });

  test('the long-press tip is part of the sheet', async () => {
    await renderButton();

    expect(screen.getByText('Appui long : basculer directement')).toBeTruthy();
  });

  test('iOS marks the reading in force with a checkmark — no radios', async () => {
    await renderButton();

    const row = (mode: string) => screen.getByTestId(`mode-row-${mode}`);
    expect(within(row('coverage')).getByTestId('check-selected')).toBeTruthy();
    expect(within(row('exposure')).queryByTestId('check-selected')).toBeNull();
    expect(screen.queryByTestId('radio')).toBeNull();
    expect(screen.queryByTestId('radio-selected')).toBeNull();
  });

  test('iOS leaves the sheet its system glass — no background color', async () => {
    await renderButton();

    expect(
      StyleSheet.flatten(screen.getByTestId('true-sheet').props.style)
        .backgroundColor,
    ).toBeUndefined();
  });

  test('a tap presents the sheet and flips nothing', async () => {
    const storage = memoryStorage();
    await renderButton(storage);

    await fireEvent.press(screen.getByTestId('mode-button'));

    expect(mockTrueSheetMethods.present).toHaveBeenCalled();
    expect(storage.writes).toEqual([]);
  });

  test('choosing Exposition flips the reading, persists it, dismisses', async () => {
    const storage = memoryStorage();
    await renderButton(storage);

    await screen.findByText('Couv.');
    await fireEvent.press(screen.getByTestId('mode-row-exposure'));

    expect(await screen.findByText('Expo.')).toBeTruthy();
    expect(storage.writes).toEqual([[MODE_STORAGE_KEY, 'exposure']]);
    expect(mockTrueSheetMethods.dismiss).toHaveBeenCalled();
  });

  test('choosing Couverture from a persisted Exposition flips back', async () => {
    const storage = memoryStorage({ [MODE_STORAGE_KEY]: 'exposure' });
    await renderButton(storage);

    await screen.findByText('Expo.');
    await fireEvent.press(screen.getByTestId('mode-row-coverage'));

    expect(await screen.findByText('Couv.')).toBeTruthy();
    expect(storage.writes).toEqual([[MODE_STORAGE_KEY, 'coverage']]);
  });

  test('a long-press flips instantly with a haptic and no sheet', async () => {
    const storage = memoryStorage();
    await renderButton(storage);

    await screen.findByText('Couv.');
    await fireEvent(screen.getByTestId('mode-button'), 'longPress');

    expect(await screen.findByText('Expo.')).toBeTruthy();
    expect(storage.writes).toEqual([[MODE_STORAGE_KEY, 'exposure']]);
    expect(Haptics.impactAsync).toHaveBeenCalledWith('medium');
    expect(mockTrueSheetMethods.present).not.toHaveBeenCalled();
  });

  describe('on Android: the text button', () => {
    let os: jest.ReplaceProperty<typeof Platform.OS>;
    beforeEach(() => {
      os = jest.replaceProperty(Platform, 'OS', 'android');
    });
    afterEach(() => os.restore());

    // The sheet's rows carry the same words: read the button's own text.
    const chipText = (text: string) =>
      within(screen.getByTestId('mode-button')).findByText(text);

    test('reads the current mode in full — no « Couv. »', async () => {
      await renderButton();

      expect(await chipText('Couverture')).toBeTruthy();
      expect(screen.queryByText('Couv.')).toBeNull();
      expect(screen.getByTestId('mode-button').props.accessibilityLabel).toBe(
        'Lecture des barres : Couverture. Choisir la lecture.',
      );
    });

    test('a persisted Exposition reads « Exposition »', async () => {
      await renderButton(memoryStorage({ [MODE_STORAGE_KEY]: 'exposure' }));

      expect(await chipText('Exposition')).toBeTruthy();
    });

    test('a 48dp touch target, no container — no border, no fill', async () => {
      await renderButton();

      const style = (testID: string) =>
        StyleSheet.flatten(
          screen.getByTestId(testID, { includeHiddenElements: true }).props
            .style,
        );
      expect(style('mode-button').height).toBe(48);
      // The pill the ripple draws in: Material's 40dp, bare.
      const surface = style('mode-button-surface');
      expect(surface.height).toBe(40);
      expect(surface.borderWidth).toBeUndefined();
      expect(surface.backgroundColor).toBeUndefined();
    });

    test("the sheet takes the palette's surface, not Material's lavender", async () => {
      await renderButton();

      expect(
        StyleSheet.flatten(screen.getByTestId('true-sheet').props.style)
          .backgroundColor,
      ).toBe('#ffffff');
    });

    test('the rows carry Material radios — the reading in force selected', async () => {
      await renderButton();

      const row = (mode: string) => screen.getByTestId(`mode-row-${mode}`);
      expect(
        within(row('coverage')).getByTestId('radio-selected'),
      ).toBeTruthy();
      expect(within(row('exposure')).getByTestId('radio')).toBeTruthy();
    });

    test('no long-press tip in the sheet', async () => {
      await renderButton();

      expect(
        screen.queryByText('Appui long : basculer directement'),
      ).toBeNull();
    });

    test('a tap presents the sheet; a long-press flips with a haptic', async () => {
      const storage = memoryStorage();
      await renderButton(storage);

      await fireEvent.press(screen.getByTestId('mode-button'));
      expect(mockTrueSheetMethods.present).toHaveBeenCalled();
      expect(storage.writes).toEqual([]);

      await fireEvent(screen.getByTestId('mode-button'), 'longPress');
      expect(await chipText('Exposition')).toBeTruthy();
      expect(storage.writes).toEqual([[MODE_STORAGE_KEY, 'exposure']]);
      expect(Haptics.impactAsync).toHaveBeenCalledWith('medium');
    });
  });
});
