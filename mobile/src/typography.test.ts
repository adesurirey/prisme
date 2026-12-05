import { Platform } from 'react-native';

import { titleTracking } from './typography';

describe('titleTracking', () => {
  test('iOS keeps the tight title tracking', () => {
    expect(titleTracking(-0.5)).toEqual({ letterSpacing: -0.5 });
  });

  test("Android keeps Roboto's own spacing", () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      expect(titleTracking(-0.5)).toEqual({});
    } finally {
      os.restore();
    }
  });
});
