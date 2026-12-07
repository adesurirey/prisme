import { light } from '@prisme/tokens';
import {
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import { Share, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ModeProvider } from '@/mode/mode';
import { OutletPage } from './OutletPage';

const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: jest.fn() }),
}));

// External links open in the in-app browser (the articles' own seam).
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(async () => ({ type: 'cancel' })),
}));

// The page reads a hand-made Outlet config, not the real one.
jest.mock('@prisme/domain', () => ({
  ...jest.requireActual('@prisme/domain'),
  outlets: require('@/test/outlet-config').testOutlets,
}));

// The header statically imports the mode pill (its sheet and haptics).
jest.mock('@lodev09/react-native-true-sheet', () => ({
  TrueSheet: require('@/chrome/true-sheet.mock').MockTrueSheet,
}));

jest.mock(
  'react-native-reanimated',
  () => require('@/test/reanimated-mock').reanimatedMock,
);

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
}));

function renderOutletPage(outletId: string) {
  return render(
    <ModeProvider>
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 59, bottom: 34, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 393, height: 852 },
        }}
      >
        <OutletPage outletId={outletId} />
      </SafeAreaProvider>
    </ModeProvider>,
  );
}

const openedUrls = () =>
  jest.mocked(WebBrowser.openBrowserAsync).mock.calls.map(([url]) => url);

beforeEach(() => {
  mockBack.mockClear();
  jest.mocked(WebBrowser.openBrowserAsync).mockClear();
});

describe('an Outlet’s page (issue #229)', () => {
  test('titled with the Outlet’s name, its Leaning dotted in its Coverage group color, then its Leaning note', async () => {
    await renderOutletPage('g1');

    expect(screen.getByText('Le Quotidien Rouge')).toBeTruthy();
    const leaning = within(screen.getByTestId('outlet-leaning'));
    expect(leaning.getByText('Gauche')).toBeTruthy();
    expect(
      StyleSheet.flatten(leaning.getByTestId('leaning-dot').props.style)
        .backgroundColor,
    ).toBe(light.gauche);
    expect(screen.getByText('Note de classement de g1.')).toBeTruthy();
  });

  test('the share pill offers the Outlet’s anchor on the Classement page; back pops', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    try {
      await renderOutletPage('g1');

      await fireEvent.press(screen.getByTestId('share-button'));
      expect(share).toHaveBeenCalledWith({
        url: 'https://leprisme.info/classement-politique-des-medias/#g1',
      });
      await fireEvent.press(screen.getByTestId('back-button'));
      expect(mockBack).toHaveBeenCalledTimes(1);
    } finally {
      share.mockRestore();
    }
  });

  test('the site badge and the paywall badge sit under the title; the badge opens the site', async () => {
    await renderOutletPage('g1');

    expect(screen.getByText('Partiellement payant')).toBeTruthy();
    await fireEvent.press(screen.getByText('quotidien-rouge.fr'));
    expect(openedUrls()).toEqual(['https://www.quotidien-rouge.fr/']);
  });

  test('« Sources et audience »: each source, the audience and the TDM check with its date', async () => {
    await renderOutletPage('g1');

    expect(screen.getByText('Sources et audience')).toBeTruthy();
    expect(screen.getByText('Source A sur g1')).toBeTruthy();
    expect(screen.getByText('— Auteur A, 2026')).toBeTruthy();
    expect(screen.getByText('Ce que dit la source A sur g1.')).toBeTruthy();
    // An undated source drops the comma.
    expect(screen.getByText('— Auteur B')).toBeTruthy();
    expect(
      screen.getByText('Audience : ACPM : 12e rang, 3 millions de visites.'),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Fouille de textes et de données (TDM) : opposition déclarée, vérifié le 6 novembre 2026',
      ),
    ).toBeTruthy();
  });

  test('without a paywall, no paywall badge; unlinked audience and a clear TDM read plainly', async () => {
    await renderOutletPage('g2');

    expect(screen.queryByText('Partiellement payant')).toBeNull();
    expect(screen.queryByText('Abonnement')).toBeNull();
    expect(screen.getByText('Audience : Audience de g2.')).toBeTruthy();
    expect(
      screen.getByText(
        'Fouille de textes et de données (TDM) : aucune opposition déclarée, vérifié le 6 novembre 2026',
      ),
    ).toBeTruthy();
  });

  test('a blocked TDM probe reads « non déterminé » with its own check date', async () => {
    await renderOutletPage('c2');

    expect(
      screen.getByText(
        'Fouille de textes et de données (TDM) : non déterminé, vérifié le 16 octobre 2026',
      ),
    ).toBeTruthy();
  });

  test('source titles and audience figures open in the in-app browser', async () => {
    await renderOutletPage('g1');

    await fireEvent.press(screen.getByText('Source B sur g1'));
    await fireEvent.press(
      screen.getByText('ACPM : 12e rang, 3 millions de visites.'),
    );
    expect(openedUrls()).toEqual([
      'https://source-b.example/g1',
      'https://www.acpm.fr/classements',
    ]);
  });

  test('an unknown Outlet id says so; back pops and the share offers the Classement page', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    try {
      await renderOutletPage('inconnu');

      expect(
        screen.getByText('Ce média ne figure pas dans le classement.'),
      ).toBeTruthy();
      await fireEvent.press(screen.getByTestId('share-button'));
      expect(share).toHaveBeenCalledWith({
        url: 'https://leprisme.info/classement-politique-des-medias/',
      });
      await fireEvent.press(screen.getByTestId('back-button'));
      expect(mockBack).toHaveBeenCalledTimes(1);
    } finally {
      share.mockRestore();
    }
  });
});
