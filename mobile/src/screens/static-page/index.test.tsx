import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import { Share } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { StaticPageRoute } from '@/data/pages';
import { ModeProvider } from '@/mode/mode';
import { collectMarkers, type MarkerNode } from '@/test/tree';
import { StaticPage } from './index';

// The router pops the chrome and pushes the static pages' links.
const mockBack = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
}));

// The header statically imports the mode pill (its sheet and haptics).
jest.mock('@lodev09/react-native-true-sheet', () => ({
  TrueSheet: require('@/chrome/true-sheet.mock').MockTrueSheet,
}));

jest.mock(
  'react-native-reanimated',
  () => require('@/test/reanimated-mock').reanimatedMock,
);

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(async () => ({ type: 'cancel' })),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
}));

beforeEach(() => {
  mockBack.mockClear();
  mockPush.mockClear();
  (WebBrowser.openBrowserAsync as jest.Mock).mockClear();
});

function renderPage(route: StaticPageRoute) {
  return render(
    <ModeProvider>
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 59, bottom: 34, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 393, height: 852 },
        }}
      >
        <StaticPage route={route} />
      </SafeAreaProvider>
    </ModeProvider>,
  );
}

const webView = () => screen.getByTestId('webview');

describe('the static-page screen (issue #229)', () => {
  // iOS: the pills' clearance at a 59 pt inset — 59 + 50 + 12 (the
  // home list's own measure); the home indicator's 34 pt below.
  test('/methode loads the Méthode page in app mode, clear of the pills', async () => {
    await renderPage('/methode');

    expect(webView().props.source).toEqual({
      uri: 'https://leprisme.info/methode/?app=1&inset-top=121&inset-bottom=34',
    });
  });

  test('/classement loads the Classement page in app mode', async () => {
    await renderPage('/classement');

    expect(webView().props.source).toEqual({
      uri: 'https://leprisme.info/classement-politique-des-medias/?app=1&inset-top=121&inset-bottom=34',
    });
  });

  test.each([
    ['/methode', 'https://leprisme.info/methode/'],
    ['/classement', 'https://leprisme.info/classement-politique-des-medias/'],
  ] as const)(
    '%s shares the plain public URL, never the app-mode one',
    async (route, url) => {
      const share = jest
        .spyOn(Share, 'share')
        .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
      try {
        await renderPage(route);

        fireEvent.press(screen.getByTestId('share-button'));
        expect(share).toHaveBeenCalledWith({ url });
      } finally {
        share.mockRestore();
      }
    },
  );

  test('no mode pill — nothing on the page reads the mode', async () => {
    await renderPage('/methode');

    expect(screen.queryByTestId('mode-button')).toBeNull();
  });

  test('the back pill pops the route', async () => {
    await renderPage('/methode');

    fireEvent.press(screen.getByTestId('back-button'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('the chrome renders above the page — the pills win hit-testing', async () => {
    const { toJSON } = await renderPage('/methode');

    // RN presses land on the topmost later sibling: the header must
    // render AFTER the WebView, or the pills go dead (issue #199).
    const markers = collectMarkers(toJSON() as MarkerNode);
    expect(markers.indexOf('back-button')).toBeGreaterThan(
      markers.indexOf('webview'),
    );
  });

  test('a loading state over the canvas until the page has loaded', async () => {
    await renderPage('/methode');

    expect(screen.getByTestId('static-page-loading')).toBeTruthy();

    await act(() => fireEvent(webView(), 'load'));
    expect(screen.queryByTestId('static-page-loading')).toBeNull();
  });

  test('offline or a failed load: an error state with a retry', async () => {
    await renderPage('/methode');

    await act(() =>
      fireEvent(webView(), 'error', {
        nativeEvent: { code: -1009, description: 'offline' },
      }),
    );
    expect(screen.getByText('Impossible de charger la page.')).toBeTruthy();
    expect(screen.queryByTestId('static-page-loading')).toBeNull();

    // The retry loads the page afresh: loading again, then the page.
    await act(() => fireEvent.press(screen.getByText('Réessayer')));
    expect(screen.queryByText('Impossible de charger la page.')).toBeNull();
    expect(screen.getByTestId('static-page-loading')).toBeTruthy();
    expect(webView().props.source).toEqual({
      uri: 'https://leprisme.info/methode/?app=1&inset-top=121&inset-bottom=34',
    });

    await act(() => fireEvent(webView(), 'load'));
    expect(screen.queryByTestId('static-page-loading')).toBeNull();
    expect(screen.queryByText('Impossible de charger la page.')).toBeNull();
  });

  test('an HTTP error status is a failed load too', async () => {
    await renderPage('/classement');

    await act(() =>
      fireEvent(webView(), 'httpError', { nativeEvent: { statusCode: 503 } }),
    );
    expect(screen.getByText('Impossible de charger la page.')).toBeTruthy();
  });

  test('a failed load stays failed when the WebView then reports it loaded', async () => {
    // Android finishes the failed page too — its load must not hide the
    // error behind a blank page.
    await renderPage('/methode');

    await act(() => fireEvent(webView(), 'error', { nativeEvent: {} }));
    await act(() => fireEvent(webView(), 'load'));
    expect(screen.getByText('Impossible de charger la page.')).toBeTruthy();
  });

  describe('a tap on a link inside the page', () => {
    const tap = (url: string): boolean =>
      webView().props.onShouldStartLoadWithRequest({ url });

    test('a same-page anchor stays in the WebView, which scrolls', async () => {
      await renderPage('/methode');

      expect(
        tap(
          'https://leprisme.info/methode/?app=1&inset-top=121&inset-bottom=34#angle-mort',
        ),
      ).toBe(true);
      expect(mockPush).not.toHaveBeenCalled();
      expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
    });

    test('the other static page pushes its native route', async () => {
      await renderPage('/classement');

      expect(tap('https://leprisme.info/methode/#angle-mort')).toBe(false);
      expect(mockPush).toHaveBeenCalledWith('/methode');
    });

    test('any other URL opens in the in-app browser, as Articles do', async () => {
      await renderPage('/classement');

      expect(tap('https://www.lemonde.fr/')).toBe(false);
      expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
        'https://www.lemonde.fr/',
        expect.objectContaining({ toolbarColor: expect.any(String) }),
      );
      expect(mockPush).not.toHaveBeenCalled();
    });
  });
});
