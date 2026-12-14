import type { Outlet, Story } from '@prisme/domain';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import fixtureEdition from '@/data/__fixtures__/edition.json';
import fixtureOutlets from '@/data/__fixtures__/outlets.json';
import { ModeProvider, type ModeStorage } from '@/mode/mode';

import { StoryCard } from './StoryCard';

// The coverage bar animates on Reanimated; Jest gets its mock.
jest.mock(
  'react-native-reanimated',
  () => require('@/test/reanimated-mock').reanimatedMock,
);

const outlets = fixtureOutlets as Outlet[];
const outletsById = new Map(outlets.map((outlet) => [outlet.id, outlet]));
// « budget »: L'Obs and Le Monde (gauche), Le Figaro (droite) — no
// centre Outlet, so a centre Blindspot.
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

async function renderCard(
  story: Story,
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
      <StoryCard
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

// Fake only the clock: the formatter compares against `new Date()`,
// and the rest of the async rendering must keep real timers.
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

describe('StoryCard', () => {
  afterEach(() => jest.useRealTimers());

  describe('trending (issue #210)', () => {
    it('shows no badge when the Story is not trending', async () => {
      await renderCard(budget);

      expect(screen.queryByText('Faits nouveaux')).toBeNull();
      expect(
        screen.getByRole('button', { name: /Couverture/ }).props
          .accessibilityHint,
      ).toBeUndefined();
    });

    it('shows « Faits nouveaux » above the title', async () => {
      await renderCard(budget, { trending: true });

      expect(screen.getByText('Faits nouveaux')).toBeTruthy();
    });

    it('is spoken first, with the explanation as the hint', async () => {
      await renderCard(budget, { trending: true });

      const card = screen.getByRole('button', { name: /^Faits nouveaux, / });
      expect(card.props.accessibilityHint).toBe(
        'Résumé mis à jour depuis votre lecture',
      );
    });

    it('scales with Dynamic Type up to 1.3×', async () => {
      await renderCard(budget, { trending: true });

      expect(
        screen.getByText('Faits nouveaux').props.maxFontSizeMultiplier,
      ).toBe(1.3);
    });
  });

  describe('age', () => {
    it('rides the meta line after the media count, from the founding instant', async () => {
      fakeNow('2026-11-10T12:20:00Z'); // founded 09:20Z — 3 h earlier
      await renderCard(budget);
      expect(screen.getByTestId('story-age')).toHaveTextContent('3h');
    });

    it('counts days for an older Story', async () => {
      fakeNow('2026-11-12T12:00:00Z');
      await renderCard(budget);
      expect(screen.getByTestId('story-age')).toHaveTextContent('2j');
    });
  });

  it('reads like the web card: title, média count, no rate', async () => {
    await renderCard(budget);

    expect(
      screen.getByText("Le budget 2027 arrive en commission à l'Assemblée"),
    ).toBeTruthy();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(screen.getByText('3 médias')).toBeTruthy();
    expect(screen.getAllByText('Angle mort')).toHaveLength(1);
  });

  it('speaks the title, the age, the coverage and each Blindspot hint as one label', async () => {
    fakeNow('2026-11-10T12:20:00Z');
    await renderCard(budget);

    expect(
      screen.getByRole('button', {
        name:
          "Le budget 2027 arrive en commission à l'Assemblée. " +
          'il y a 3h. ' +
          'Couverture : 3 médias sur 3 — 2 gauche, 0 centre, 1 droite. ' +
          'Aucun média centre ne semble couvrir ce sujet.',
      }),
    ).toBeTruthy();
  });

  it('a tap on the card opens the Story', async () => {
    const { onPress } = await renderCard(budget);

    fireEvent.press(screen.getByRole('button', { name: /^Le budget/ }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws no photo credit on the thumbnail, even with an image', async () => {
    await renderCard(illustrated);

    expect(screen.getByTestId('story-thumbnail')).toBeTruthy();
    expect(screen.queryByTestId('photo-caption')).toBeNull();
  });

  it('keeps the thumbnail with the placeholder when the Story has no image', async () => {
    await renderCard(budget);

    expect(screen.getByTestId('story-thumbnail')).toBeTruthy();
    expect(screen.queryByTestId('photo-caption')).toBeNull();
  });
});
