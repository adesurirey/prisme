import { existsSync } from 'node:fs';
import path from 'node:path';
import { dark, light } from '@prisme/tokens';
import appJson from './app.json';

/**
 * The app's identity (issue #232): identifiers the EAS project and the
 * `prisme://` scheme hang on, App Store export compliance, and the
 * icon/splash colors — which must stay the tokens' canvas, since Prisme
 * has no brand color (docs/brand.md). app.json is JSON and cannot import
 * the tokens, so this test is what keeps the two from drifting.
 */
const { expo } = appJson;

type SplashPlugin = [
  'expo-splash-screen',
  {
    backgroundColor: string;
    image: string;
    dark: { backgroundColor: string; image: string };
  },
];

const splash = (expo.plugins as unknown[]).find(
  (plugin): plugin is SplashPlugin =>
    Array.isArray(plugin) && plugin[0] === 'expo-splash-screen',
)?.[1];

describe('app identity', () => {
  it('is named prisme: slug and URL scheme', () => {
    expect(expo.slug).toBe('prisme');
    expect(expo.scheme).toBe('prisme');
  });

  it('declares no non-exempt encryption, so App Store Connect never blocks a build on it', () => {
    expect(expo.ios.infoPlist.ITSAppUsesNonExemptEncryption).toBe(false);
  });

  it('paints the splash on the canvas, light and dark', () => {
    expect(splash?.backgroundColor).toBe(light.canvas);
    expect(splash?.dark.backgroundColor).toBe(dark.canvas);
    expect(splash?.dark.image).not.toBe(splash?.image);
  });

  it('puts the Android adaptive icon on the canvas', () => {
    expect(expo.android.adaptiveIcon.backgroundColor).toBe(light.canvas);
  });

  it("makes the Android theme primary color the ink, not Expo's template blue", () => {
    expect(expo.primaryColor).toBe(light.ink);
  });

  it('references only assets that exist, none of them an Expo template', () => {
    const assets = [
      expo.icon,
      expo.ios.icon,
      expo.android.adaptiveIcon.foregroundImage,
      expo.android.adaptiveIcon.monochromeImage,
      splash?.image,
      splash?.dark.image,
    ];
    for (const asset of assets) {
      expect(asset).toBeDefined();
      expect(existsSync(path.join(__dirname, asset as string))).toBe(true);
      expect(asset).not.toMatch(/expo/i);
    }
  });
});
