import { light } from '@prisme/tokens';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Share, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ModeProvider } from '@/mode/mode';
import { collectMarkers, type MarkerNode } from '@/test/tree';
import { Methode } from './index';

// The router pops the chrome (issue #195's push; the story's seam) and
// pushes the Classement (issue #229's cross-page links).
const mockBack = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
}));

// The page counts the Outlets of a hand-counted config, not the real one.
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

function renderMethode() {
  return render(
    <ModeProvider>
      <SafeAreaProvider
        initialMetrics={{
          insets: { top: 59, bottom: 34, left: 0, right: 0 },
          frame: { x: 0, y: 0, width: 393, height: 852 },
        }}
      >
        <Methode />
      </SafeAreaProvider>
    </ModeProvider>,
  );
}

describe('the Méthode screen (issue #199)', () => {
  test('the share pill offers the page’s public URL', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    try {
      await renderMethode();

      fireEvent.press(screen.getByTestId('share-button'));
      expect(share).toHaveBeenCalledWith({
        url: 'https://leprisme.info/methode/',
      });
    } finally {
      share.mockRestore();
    }
  });

  test('no mode pill — nothing on the page reads the mode', async () => {
    await renderMethode();

    expect(screen.queryByTestId('mode-button')).toBeNull();
  });

  test('the back pill pops the route', async () => {
    await renderMethode();

    fireEvent.press(screen.getByTestId('back-button'));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('the chrome renders above the content — the pills win hit-testing', async () => {
    const { toJSON } = await renderMethode();

    // RN presses land on the topmost later sibling: the header must
    // render AFTER the scroll's content, or the pills go dead (the
    // simulator-found bug, issue #199).
    const markers = collectMarkers(toJSON() as MarkerNode);
    expect(markers.indexOf('back-button')).toBeGreaterThan(
      markers.indexOf('Comment fonctionne Prisme'),
    );
  });
});

describe('the Méthode page (issue #229)', () => {
  beforeEach(() => mockPush.mockClear());

  test('the web title, the intro, then the five sections in web order', async () => {
    const { toJSON } = await renderMethode();

    expect(screen.getByText('Comment fonctionne Prisme')).toBeTruthy();
    expect(
      screen.getByText(/^Cette page explique d’où viennent les articles/),
    ).toBeTruthy();
    const markers = collectMarkers(toJSON() as MarkerNode);
    const sections = [
      'Ce que Prisme montre',
      'Comment se forment les sujets',
      'On classe les médias, pas les articles',
      'L’angle mort',
      'Ce que Prisme ne fait pas',
    ].map((heading) => markers.indexOf(heading));
    expect(sections.every((index) => index >= 0)).toBe(true);
    expect([...sections].sort((a, b) => a - b)).toEqual(sections);
  });

  test('the camps are counted from the Outlet config', async () => {
    await renderMethode();

    // The hand-counted test config: 2 + 2 left, 3 centre, 2 + 4 right.
    // (RNTL's default normalizer folds the no-break spaces to plain ones.)
    expect(
      screen.getByText(
        /^Sur Prisme, les médias sont regroupés en trois camps : 4 à gauche \(dont 2 au centre gauche\), 3 au centre et 6 à droite \(dont 2 au centre droit\)\. /,
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(/la répartition inégale des 13 médias reflète/),
    ).toBeTruthy();
  });

  test('both links to the Classement push its route', async () => {
    await renderMethode();

    const links = screen.getAllByText('« Classement politique des médias »');
    expect(links).toHaveLength(2);
    for (const link of links) await fireEvent.press(link);
    expect(mockPush.mock.calls).toEqual([['/classement'], ['/classement']]);
  });

  test('links read in ink, semibold, never underlined, and dim while pressed', async () => {
    await renderMethode();

    const [link] = screen.getAllByText('« Classement politique des médias »');
    const style = () => StyleSheet.flatten(link!.props.style);
    expect(style()).toMatchObject({ color: light.ink, fontWeight: '600' });
    expect(style().textDecorationLine ?? 'none').toBe('none');

    await fireEvent(link!, 'pressIn');
    expect(style().color).toBe(light.faint);
    await fireEvent(link!, 'pressOut');
    expect(style().color).toBe(light.ink);
  });
});
