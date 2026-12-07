import { Stack } from 'expo-router';
import {
  act,
  renderRouter,
  screen,
  testRouter,
} from 'expo-router/testing-library';
import { Text } from 'react-native';

import { unstable_settings } from '@/app/_layout';

/**
 * A cold deep link (a shared Story, a universal link) must not open on a
 * dead end: the root Stack anchors « À la une » under any route, so back
 * and swipe-back always have somewhere to go. The real layout's settings
 * over stub screens — the providers are not the point here.
 */

const stub = (name: string) => () => <Text>{name}</Text>;

const routes = (initialUrl: string) =>
  renderRouter(
    {
      _layout: {
        default: () => <Stack screenOptions={{ headerShown: false }} />,
        unstable_settings,
      },
      index: stub('home'),
      classement: stub('classement'),
      'classement/[outlet]': stub('outlet'),
      methode: stub('methode'),
      '[day]/[slug]': stub('story'),
    },
    { initialUrl },
  );

describe('cold deep links land above « À la une »', () => {
  test.each([
    '/2026-12-07/une-story',
    '/classement',
    '/classement/lemonde',
    '/methode',
  ])('%s: back returns to the home', async (path) => {
    const router = await routes(path);
    expect(router.getPathname()).toBe(path);

    expect(testRouter.canGoBack()).toBe(true);
    await act(() => testRouter.back());
    // The anchor inherits the link's params; the home reads none.
    expect(router.getPathname()).toBe('/');
    expect(screen.getByText('home')).toBeTruthy();
  });
});
