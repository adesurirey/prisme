import type { Outlet, Story } from '@prisme/domain';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import fixtureEdition from '@/data/__fixtures__/edition.json';
import fixtureOutlets from '@/data/__fixtures__/outlets.json';
import { ModeProvider, type ModeStorage } from '@/mode/mode';

import {
  CreditDismissalContext,
  createCreditDismissal,
} from './credit-dismissal';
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
// « cyclone »: Le Monde (gauche), Le Figaro (droite) — centre absent
// too (a Blindspot needs no Outlet threshold).
const cyclone = fixtureEdition.stories[1] as Story;

/** The budget Story with a hotlinked image on Le Figaro's Article. */
const illustrated: Story = {
  ...budget,
  articles: budget.articles.map((article) =>
    article.outletId === 'le-figaro'
      ? { ...article, imageUrl: 'https://img.example/budget.jpg' }
      : article,
  ),
};

// The rate keeps its narrow no-break space: RNTL's default normalizer
// would fold it into a plain one.
const exact = { normalizer: (text: string) => text };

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
    dismissal = createCreditDismissal(),
  }: {
    mode?: string | null;
    onPress?: () => void;
    dismissal?: ReturnType<typeof createCreditDismissal>;
  } = {},
) {
  await render(
    <ModeProvider storage={storage(mode)}>
      <CreditDismissalContext.Provider value={dismissal}>
        <StoryCard
          story={story}
          outletsById={outletsById}
          totalOutlets={outlets.length}
          onPress={onPress}
        />
      </CreditDismissalContext.Provider>
    </ModeProvider>,
  );
  // The ModeProvider's stored mode lands a tick after mount.
  await act(async () => undefined);
  return { onPress, dismissal };
}

describe('StoryCard', () => {
  it('reads like the web card: title, rate with the leaning initial, média count', async () => {
    await renderCard(budget);

    expect(
      screen.getByText("Le budget 2027 arrive en commission à l'Assemblée"),
    ).toBeTruthy();
    expect(screen.getByText('67\u202F% G', exact)).toBeTruthy();
    expect(screen.getByText('3 médias')).toBeTruthy();
    expect(screen.getAllByText('Angle mort')).toHaveLength(1);
  });

  it('swaps the rate and the dominant leaning to the Exposition reading', async () => {
    await renderCard(cyclone, { mode: 'exposure' });

    // Le Figaro's Reach outweighs Le Monde's: droite leads, 53 %.
    expect(screen.getByText('53\u202F% D', exact)).toBeTruthy();
    expect(screen.getByText('2 médias')).toBeTruthy();
  });

  it('speaks the title, the coverage and each Blindspot hint as one label', async () => {
    await renderCard(budget);

    expect(
      screen.getByRole('button', {
        name:
          "Le budget 2027 arrive en commission à l'Assemblée. " +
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

  it('a tap on ⓘ unfolds the photo credit and never opens the Story', async () => {
    const { onPress } = await renderCard(illustrated);
    expect(screen.queryByText('Photo : Le Figaro')).toBeNull();

    await fireEvent.press(screen.getByTestId('image-credit'));
    expect(screen.getByText('Photo : Le Figaro')).toBeTruthy();

    // A second tap folds it back.
    await fireEvent.press(screen.getByTestId('image-credit'));
    expect(screen.queryByText('Photo : Le Figaro')).toBeNull();
    expect(onPress).not.toHaveBeenCalled();
  });

  it('a scroll folds an open credit', async () => {
    const { dismissal } = await renderCard(illustrated);
    await fireEvent.press(screen.getByTestId('image-credit'));
    expect(screen.getByText('Photo : Le Figaro')).toBeTruthy();

    await act(async () => dismissal.dismiss());

    expect(screen.queryByText('Photo : Le Figaro')).toBeNull();
  });

  it('keeps the thumbnail with the placeholder, and no credit, when the Story has no image', async () => {
    await renderCard(budget);

    expect(screen.getByTestId('story-thumbnail')).toBeTruthy();
    expect(screen.queryByTestId('image-credit')).toBeNull();
  });
});
