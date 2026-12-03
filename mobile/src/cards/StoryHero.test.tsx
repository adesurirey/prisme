import type { Outlet, Story } from '@prisme/domain';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';

import fixtureEdition from '@/data/__fixtures__/edition.json';
import fixtureOutlets from '@/data/__fixtures__/outlets.json';
import { ModeProvider, type ModeStorage } from '@/mode/mode';

import {
  CreditDismissalContext,
  createCreditDismissal,
} from './credit-dismissal';
import { StoryHero } from './StoryHero';

// The coverage bar and the press animate on Reanimated; Jest gets its mock.
jest.mock(
  'react-native-reanimated',
  () => require('@/test/reanimated-mock').reanimatedMock,
);

const outlets = fixtureOutlets as Outlet[];
const outletsById = new Map(outlets.map((outlet) => [outlet.id, outlet]));
// « budget »: L'Obs and Le Monde (gauche), Le Figaro (droite) — no
// centre Outlet, so a centre Blindspot. 2 gauche / 1 droite: 67 % / 33 %
// in Couverture.
const budget = fixtureEdition.stories[0] as Story;

/** The budget Story with a hotlinked image on Le Figaro's Article. */
const illustrated: Story = {
  ...budget,
  articles: budget.articles.map((article) =>
    article.outletId === 'le-figaro'
      ? { ...article, imageUrl: 'https://img.example/budget.jpg' }
      : article,
  ),
};

function storage(mode: string | null): ModeStorage {
  return {
    getItem: async () => mode,
    setItem: async () => undefined,
  };
}

async function renderHero(
  story: Story = illustrated,
  {
    mode = null,
    onPress = jest.fn(),
    dismissal = createCreditDismissal(),
    trending,
  }: {
    mode?: string | null;
    onPress?: () => void;
    dismissal?: ReturnType<typeof createCreditDismissal>;
    trending?: boolean;
  } = {},
) {
  await render(
    <ModeProvider storage={storage(mode)}>
      <CreditDismissalContext.Provider value={dismissal}>
        <StoryHero
          story={story}
          outletsById={outletsById}
          totalOutlets={outlets.length}
          onPress={onPress}
          trending={trending}
        />
      </CreditDismissalContext.Provider>
    </ModeProvider>,
  );
  // The ModeProvider's stored mode lands a tick after mount.
  await act(async () => undefined);
  return { onPress, dismissal };
}

// Fake only the clock: the formatter compares against `new Date()`.
const fakeNow = (iso: string) =>
  jest.useFakeTimers({
    now: new Date(iso),
    doNotFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'setImmediate',
      'clearImmediate',
      'nextTick',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
    ],
  });

describe('StoryHero', () => {
  afterEach(() => jest.useRealTimers());

  it('reads like the web hero: Section, title, « Couvert par N médias », « publié il y a … »', async () => {
    fakeNow('2026-11-10T12:20:00Z'); // founded 09:20Z — 3 h earlier
    await renderHero();

    expect(screen.getByText('Politique')).toBeTruthy();
    expect(
      screen.getByText("Le budget 2027 arrive en commission à l'Assemblée"),
    ).toBeTruthy();
    expect(screen.getByText('Couvert par 3 médias')).toBeTruthy();
    expect(screen.getByText('publié il y a 3 heures')).toBeTruthy();
  });

  describe('coverage bar', () => {
    // The bar is hidden from accessibility on purpose (the hero's label
    // speaks the coverage): queries reach it explicitly.
    const hidden = { includeHiddenElements: true };
    const legend = (text: string) => screen.getByText(text, hidden);
    const legendOrNull = (text: string) => screen.queryByText(text, hidden);
    const segment = (group: string) =>
      screen.getByTestId(`coverage-segment-${group}`, hidden);
    const segmentOrNull = (group: string) =>
      screen.queryByTestId(`coverage-segment-${group}`, hidden);
    const layoutWidth = (group: string, width: number) =>
      act(() => {
        fireEvent(segment(group), 'layout', {
          nativeEvent: { layout: { x: 0, y: 0, width, height: 24 } },
        });
      });

    it('labels each segment with its initial and Couverture rate until it is wide', async () => {
      await renderHero();

      expect(legend('G\u00A067\u202F%')).toBeTruthy();
      expect(legend('D\u00A033\u202F%')).toBeTruthy();
      // No Centre Outlet: no Centre segment.
      expect(segmentOrNull('centre')).toBeNull();
    });

    it('spells the leaning out on a segment of 100 pt or more, the initial under', async () => {
      await renderHero();

      await layoutWidth('gauche', 100);
      await layoutWidth('droite', 99);

      expect(legend('Gauche\u00A067\u202F%')).toBeTruthy();
      expect(legend('D\u00A033\u202F%')).toBeTruthy();

      await layoutWidth('gauche', 80);
      expect(legend('G\u00A067\u202F%')).toBeTruthy();
    });

    it('reads the rates of the Exposition mode when the app is in it', async () => {
      await renderHero(illustrated, { mode: 'exposure' });

      // Reach-weighted (√ visits): 54 % gauche, 46 % droite.
      expect(legend('G\u00A054\u202F%')).toBeTruthy();
      expect(legend('D\u00A046\u202F%')).toBeTruthy();
      expect(legendOrNull('G\u00A067\u202F%')).toBeNull();
    });
  });

  it('speaks the title, the age, the coverage and each Blindspot hint as one label', async () => {
    fakeNow('2026-11-10T12:20:00Z');
    await renderHero();

    expect(
      screen.getByRole('button', {
        name:
          "Le budget 2027 arrive en commission à l'Assemblée. " +
          'il y a 3 heures. ' +
          'Couverture : 3 médias sur 3 — 2 gauche, 0 centre, 1 droite. ' +
          'Aucun média centre ne semble couvrir ce sujet.',
      }),
    ).toBeTruthy();
  });

  it('a tap on the hero opens the Story', async () => {
    const { onPress } = await renderHero();

    fireEvent.press(screen.getByRole('button', { name: /^Le budget/ }));

    expect(onPress).toHaveBeenCalledWith(illustrated);
  });

  it('a tap on ⓘ unfolds the photo credit and never opens the Story', async () => {
    const { onPress } = await renderHero();
    expect(screen.queryByText('Photo : Le Figaro')).toBeNull();

    await fireEvent.press(screen.getByTestId('image-credit'));
    expect(screen.getByText('Photo : Le Figaro')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('image-credit'));
    expect(screen.queryByText('Photo : Le Figaro')).toBeNull();
    expect(onPress).not.toHaveBeenCalled();
  });

  it('a scroll folds an open credit', async () => {
    const { dismissal } = await renderHero();
    await fireEvent.press(screen.getByTestId('image-credit'));

    await act(async () => dismissal.dismiss());

    expect(screen.queryByText('Photo : Le Figaro')).toBeNull();
  });

  it('holds the « Faits nouveaux » slot over the image, empty when the Story is not trending', async () => {
    await renderHero();
    expect(screen.getByTestId('hero-badge-slot')).toBeTruthy();
    expect(screen.queryByText('Faits nouveaux')).toBeNull();
    expect(
      screen.getByRole('button', { name: /Couverture/ }).props
        .accessibilityHint,
    ).toBeUndefined();
  });

  describe('trending (issue #210)', () => {
    it('shows « Faits nouveaux » in the slot', async () => {
      await renderHero(illustrated, { trending: true });

      expect(screen.getByText('Faits nouveaux')).toBeTruthy();
    });

    it('is spoken first, with the explanation as the hint', async () => {
      await renderHero(illustrated, { trending: true });

      const hero = screen.getByRole('button', { name: /^Faits nouveaux, / });
      expect(hero.props.accessibilityHint).toBe(
        'Résumé mis à jour depuis votre lecture',
      );
    });

    it('scales with Dynamic Type up to 1.3×', async () => {
      await renderHero(illustrated, { trending: true });

      expect(
        screen.getByText('Faits nouveaux').props.maxFontSizeMultiplier,
      ).toBe(1.3);
    });
  });

  describe('height', () => {
    const heroHeight = () =>
      StyleSheet.flatten(
        screen.getByRole('button', { name: /Couverture/ }).props.style,
      ).minHeight;
    const longTitle = `${budget.title} ${budget.title} ${budget.title}`;

    // The hero reads the window; pin a Pro Max-ish one.
    beforeEach(() => {
      jest.spyOn(Dimensions, 'get').mockReturnValue({
        width: 430,
        height: 932,
        scale: 3,
        fontScale: 1,
      });
    });
    afterEach(() => jest.restoreAllMocks());

    it('is the same whatever the title, so swiping between sorts never shifts it', async () => {
      await renderHero(illustrated);
      const short = heroHeight();
      await screen.unmount();

      await renderHero({ ...illustrated, title: longTitle });

      expect(heroHeight()).toBe(short);
      // 40 % of the 932 pt window.
      expect(short).toBeCloseTo(372.8);
    });

    it('never drops under 300 pt on a small screen', async () => {
      jest.spyOn(Dimensions, 'get').mockReturnValue({
        width: 375,
        height: 667,
        scale: 2,
        fontScale: 1,
      });
      await renderHero(illustrated);

      expect(heroHeight()).toBe(300);
    });
  });
});
