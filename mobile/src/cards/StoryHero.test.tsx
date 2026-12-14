import type { Outlet, Story } from '@prisme/domain';
import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react-native';
import { Platform, StyleSheet } from 'react-native';

import { FROST_CLEARANCE } from '@/chrome/metrics';
import fixtureEdition from '@/data/__fixtures__/edition.json';
import fixtureOutlets from '@/data/__fixtures__/outlets.json';
import { ModeProvider, type ModeStorage } from '@/mode/mode';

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
    trending,
  }: {
    mode?: string | null;
    onPress?: () => void;
    trending?: boolean;
  } = {},
) {
  await render(
    <ModeProvider storage={storage(mode)}>
      <StoryHero
        story={story}
        outletsById={outletsById}
        totalOutlets={outlets.length}
        onPress={onPress}
        trending={trending}
      />
    </ModeProvider>,
  );
  // The ModeProvider's stored mode lands a tick after mount.
  await act(async () => undefined);
  return { onPress };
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

  it('reads like the web hero: title, « Couvert par N médias », « publié il y a … »', async () => {
    fakeNow('2026-11-10T12:20:00Z'); // founded 09:20Z — 3 h earlier
    await renderHero();

    // No Section label: the list cards do not show it either.
    expect(screen.queryByText('Politique')).toBeNull();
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

  it('speaks the title, the age, the coverage, each Blindspot hint and the credit as one label', async () => {
    fakeNow('2026-11-10T12:20:00Z');
    await renderHero();

    expect(
      screen.getByRole('button', {
        name:
          "Le budget 2027 arrive en commission à l'Assemblée. " +
          'il y a 3 heures. ' +
          'Couverture : 3 médias sur 3 — 2 gauche, 0 centre, 1 droite. ' +
          'Aucun média centre ne semble couvrir ce sujet. ' +
          'Crédit photo : Le Figaro.',
      }),
    ).toBeTruthy();
  });

  it('a tap on the hero opens the Story', async () => {
    const { onPress } = await renderHero();

    fireEvent.press(screen.getByRole('button', { name: /^Le budget/ }));

    expect(onPress).toHaveBeenCalledWith(illustrated);
  });

  it('pins the Photo credit line on the photo, plain text inside the one button (#242)', async () => {
    await renderHero();

    // On the photo's corner: inside its box, no height of its own.
    expect(
      within(screen.getByTestId('hero-photo')).getByTestId('photo-caption'),
    ).toHaveTextContent('Le Figaro');
    // No link of its own, no ⓘ: the hero stays one button…
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByTestId('image-credit')).toBeNull();
    // …whose spoken name ends with the credit.
    expect(
      screen.getByRole('button', { name: /\. Crédit photo : Le Figaro\.$/ }),
    ).toBeTruthy();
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

  describe('photo', () => {
    const photoHeight = () =>
      StyleSheet.flatten(screen.getByTestId('hero-photo').props.style)
        .aspectRatio;
    const longTitle = `${budget.title} ${budget.title} ${budget.title}`;

    it('is a fixed-ratio band, whatever the title, so swiping between sorts never shifts it', async () => {
      await renderHero(illustrated);
      const short = photoHeight();
      await screen.unmount();

      await renderHero({ ...illustrated, title: longTitle });

      expect(photoHeight()).toBe(short);
      expect(short).toBeCloseTo(16 / 9);
    });
  });

  describe('top edge', () => {
    // The card is the photo's parent.
    const cardTop = () =>
      StyleSheet.flatten(screen.getByTestId('hero-photo').parent?.props.style)
        ?.marginTop;

    test('iOS clears the header melt above the photo', async () => {
      await renderHero();

      expect(cardTop()).toBe(FROST_CLEARANCE);
    });

    test("Android's photo meets the bar, no gap", async () => {
      const os = jest.replaceProperty(Platform, 'OS', 'android');
      try {
        await renderHero();

        expect(cardTop()).toBeUndefined();
      } finally {
        os.restore();
      }
    });
  });
});
