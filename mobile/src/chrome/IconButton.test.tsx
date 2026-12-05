import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform, StyleSheet, Text } from 'react-native';

import { IconButton } from './IconButton';

async function renderButton(
  props: { onPress?: () => void; disabled?: boolean } = {},
) {
  await render(
    <IconButton
      accessibilityLabel="Partager"
      testID="icon-button"
      onPress={props.onPress ?? (() => undefined)}
      disabled={props.disabled}
    >
      <Text>glyph</Text>
    </IconButton>,
  );
  return screen.getByTestId('icon-button');
}

describe('IconButton', () => {
  test('fires its press and announces its label', async () => {
    const onPress = jest.fn();
    const button = await renderButton({ onPress });

    expect(button.props.accessibilityLabel).toBe('Partager');
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  describe('on Android', () => {
    let os: jest.ReplaceProperty<typeof Platform.OS>;
    beforeEach(() => {
      os = jest.replaceProperty(Platform, 'OS', 'android');
    });
    afterEach(() => os.restore());

    test('is a bare 48dp target — no container, no border', async () => {
      const button = await renderButton();

      const style = StyleSheet.flatten(button.props.style);
      expect(style.width).toBe(48);
      expect(style.height).toBe(48);
      expect(style.backgroundColor).toBeUndefined();
      expect(style.borderWidth).toBeUndefined();
    });

    test('ripples round and borderless — the 40dp state layer', async () => {
      const button = await renderButton();

      // What Pressable hands the native view for `android_ripple`.
      expect(button.props.nativeBackgroundAndroid).toMatchObject({
        type: 'RippleAndroid',
        borderless: true,
        rippleRadius: 20,
      });
    });

    test('disabled, it dims to Material opacity and presses nothing', async () => {
      const onPress = jest.fn();
      const button = await renderButton({ onPress, disabled: true });

      expect(StyleSheet.flatten(button.props.style).opacity).toBe(0.38);
      expect(button.props.accessibilityState?.disabled).toBe(true);
      await fireEvent.press(button);
      expect(onPress).not.toHaveBeenCalled();
    });
  });
});
