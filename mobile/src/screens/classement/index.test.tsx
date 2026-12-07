import {
  fireEvent,
  getDefaultNormalizer,
  render,
  screen,
} from '@testing-library/react-native';
import { Share } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ModeProvider } from '@/mode/mode';
import { collectMarkers, type MarkerNode } from '@/test/tree';
import { Classement } from './index';

// The router pops the chrome (issue #195's push; the story's seam) and
// pushes the Méthode (issue #229's cross-page links).
const mockBack = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
}));

// The page renders a hand-counted Outlet config, not the real one.
jest.mock('@prisme/domain', () => {
  const config = require('@/test/outlet-config');
  return {
    ...jest.requireActual('@prisme/domain'),
    outlets: config.testOutlets,
    excludedOutlets: config.testExcludedOutlets,
    OUTLETS_CHECKED_AT: config.TEST_OUTLETS_CHECKED_AT,
  };
});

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

function renderClassement() {
  return render(
    <ModeProvider>
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 59, bottom: 34, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 393, height: 852 },
        }}
      >
        <Classement />
      </SafeAreaProvider>
    </ModeProvider>,
  );
}

describe('the Classement screen (issue #199)', () => {
  test('the share pill offers the page’s public URL', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    try {
      await renderClassement();

      fireEvent.press(screen.getByTestId('share-button'));
      // The literal — the site's own slug, trailing slash.
      expect(share).toHaveBeenCalledWith({
        url: 'https://leprisme.info/classement-politique-des-medias/',
      });
    } finally {
      share.mockRestore();
    }
  });

  test('no mode pill — nothing on the page reads the mode', async () => {
    await renderClassement();

    expect(screen.queryByTestId('mode-button')).toBeNull();
  });

  test('the back pill pops the route', async () => {
    await renderClassement();

    fireEvent.press(screen.getByTestId('back-button'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('the chrome renders above the content — the pills win hit-testing', async () => {
    const { toJSON } = await renderClassement();

    // RN presses land on the topmost later sibling: the header must
    // render AFTER the scroll's content, or the pills go dead (the
    // simulator-found bug, issue #199).
    const markers = collectMarkers(toJSON() as MarkerNode);
    expect(markers.indexOf('back-button')).toBeGreaterThan(
      markers.indexOf('Classement politique des médias'),
    );
  });
});

describe('the Classement page (issue #229)', () => {
  beforeEach(() => mockPush.mockClear());

  test('the update date, the intro, the charts slot, then the sections in web order', async () => {
    const { toJSON } = await renderClassement();

    expect(screen.getByText('Mis à jour le 6 novembre 2026')).toBeTruthy();
    // (RNTL's default normalizer folds the no-break spaces to plain ones.)
    expect(
      screen.getByText(
        /^Prisme suit les articles de 13 médias français\. Chaque média est classé à la main dans l’une de cinq tendances : gauche, centre gauche, centre, centre droit ou droite\. Sur Prisme, ces tendances/,
      ),
    ).toBeTruthy();
    const markers = collectMarkers(toJSON() as MarkerNode);
    const order = [
      'Mis à jour le 6 novembre 2026',
      'classement-charts',
      'On classe les médias, pas les articles',
      'Une sélection qui ne cherche pas l’équilibre',
      'Les médias exclus',
      'Média par média',
    ].map((marker) => markers.indexOf(marker));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  test('the selection is counted per Leaning from the Outlet config', async () => {
    await renderClassement();

    expect(
      screen.getByText(
        /^Les 13 médias sont retenus pour leur audience et leur poids éditorial, pas pour équilibrer les camps\. La répartition est donc inégale : 2 à gauche, 2 au centre gauche, 3 au centre, 2 au centre droit et 4 à droite, à l’image/,
      ),
    ).toBeTruthy();
  });

  test('the Méthode links push its route — the angle-mort anchor opens the page at its top', async () => {
    await renderClassement();

    await fireEvent.press(screen.getByText('« Comment fonctionne Prisme »'));
    await fireEvent.press(screen.getByText('« L’angle mort »'));
    expect(mockPush.mock.calls).toEqual([['/methode'], ['/methode']]);
  });

  test('each excluded outlet shows its name and its public reason, French-typeset', async () => {
    await renderClassement();

    expect(screen.getByText('Le Bloqué')).toBeTruthy();
    // The no-break space before the colon survives (frenchTypography).
    expect(
      screen.getByText(
        'Le Bloqué bloque nos programmes\u00a0: nous l’ajouterons plus tard.',
        { normalizer: getDefaultNormalizer({ collapseWhitespace: false }) },
      ),
    ).toBeTruthy();
  });
});
