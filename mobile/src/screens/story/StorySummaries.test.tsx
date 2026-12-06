import type { Outlet, Story } from '@prisme/domain';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import fixtureEdition from '@/data/__fixtures__/edition.json';
import fixtureOutlets from '@/data/__fixtures__/outlets.json';

import { StorySummaries } from './StorySummaries';

const outlets = fixtureOutlets as Outlet[];
// Fixture Outlets plus one centre Outlet, as the story screen's tests do.
const outletsById = new Map(
  [
    ...outlets,
    { ...outlets[0]!, id: 'le-centre', leaning: 'centre' } as Outlet,
  ].map((outlet) => [outlet.id, outlet]),
);

// « budget »: L'Obs and Le Monde (gauche), Le Figaro (droite): no centre
// coverage.
const budget = fixtureEdition.stories[0] as unknown as Story;

/** The budget Story plus one Article from the centre Outlet. */
const withCentre = (extra: Partial<Story>): Story => ({
  ...budget,
  articles: [
    ...budget.articles,
    { ...budget.articles[0]!, outletId: 'le-centre' },
  ],
  summaries: undefined,
  differences: undefined,
  ...extra,
});

const story = (extra: Partial<Story>): Story => ({
  ...budget,
  summaries: undefined,
  differences: undefined,
  ...extra,
});

const renderSummaries = (s: Story) =>
  render(<StorySummaries story={s} outletsById={outletsById} />);

describe('the Résumés and Comparaison section (issue #222)', () => {
  test('hidden entirely without summaries nor differences', async () => {
    await renderSummaries(story({}));
    expect(screen.queryByTestId('story-prism')).toBeNull();
    expect(screen.queryByText('Synthèse générée par Prisme')).toBeNull();
  });

  test('segments: Gauche | Centre | Droite', async () => {
    await renderSummaries(story({ summaries: { gauche: ['g1'] } }));
    for (const label of ['Gauche', 'Centre', 'Droite']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  test('opens on the first covered group when Centre has no summary', async () => {
    await renderSummaries(
      story({
        summaries: { gauche: ['Bullet gauche'], droite: ['Bullet droite'] },
      }),
    );
    expect(screen.getByText('Bullet gauche')).toBeTruthy();
    expect(screen.queryByText('Bullet droite')).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Gauche', selected: true }),
    ).toBeTruthy();
  });

  test('opens on Centre when it has a summary', async () => {
    await renderSummaries(
      withCentre({
        summaries: { gauche: ['Bullet gauche'], centre: ['Bullet centre'] },
      }),
    );
    expect(screen.getByText('Bullet centre')).toBeTruthy();
    expect(screen.queryByText('Bullet gauche')).toBeNull();
  });

  test('picking a segment swaps the panel', async () => {
    await renderSummaries(
      story({
        summaries: { gauche: ['Bullet gauche'], droite: ['Bullet droite'] },
      }),
    );
    await fireEvent.press(screen.getByText('Droite'));
    expect(screen.getByText('Bullet droite')).toBeTruthy();
    expect(screen.queryByText('Bullet gauche')).toBeNull();
  });

  test('a group without coverage: « Non couvert par … »', async () => {
    await renderSummaries(story({ summaries: { gauche: ['g'] } }));
    await fireEvent.press(screen.getByText('Centre'));
    expect(screen.getByText('Non couvert par le centre')).toBeTruthy();
  });

  test('no coverage at all opens on Gauche, « Non couvert par la gauche »', async () => {
    await render(
      <StorySummaries
        story={story({ summaries: {}, articles: [] })}
        outletsById={outletsById}
      />,
    );
    expect(screen.getByText('Non couvert par la gauche')).toBeTruthy();
  });

  test('a covered group without a summary: « Résumé indisponible. »', async () => {
    await renderSummaries(story({ summaries: { gauche: ['g'] } }));
    await fireEvent.press(screen.getByText('Droite'));
    expect(screen.getByText('Résumé indisponible.')).toBeTruthy();
  });

  test('the summary bullets read as a list', async () => {
    await renderSummaries(story({ summaries: { gauche: ['un', 'deux'] } }));
    expect(screen.getByTestId('bullet-list').props.accessibilityRole).toBe(
      'list',
    );
    expect(screen.getAllByTestId('bullet-item')).toHaveLength(2);
  });

  const openComparaison = () =>
    fireEvent.press(screen.getByTestId('comparaison-button'));

  test('Comparaison is a button apart: closed on open, it swaps the panel', async () => {
    await renderSummaries(
      story({
        summaries: { gauche: ['Bullet gauche'] },
        differences: ['Diff un', 'Diff deux'],
      }),
    );
    expect(screen.getByText('Comparaison')).toBeTruthy();
    // Never both blocks at once.
    expect(screen.queryByText('Diff un')).toBeNull();
    expect(
      screen.getByTestId('comparaison-button').props.accessibilityState
        .selected,
    ).toBe(false);

    await openComparaison();
    expect(screen.getByText('Diff un')).toBeTruthy();
    expect(screen.getByText('Diff deux')).toBeTruthy();
    expect(screen.queryByText('Bullet gauche')).toBeNull();
    expect(
      screen.getByTestId('comparaison-button').props.accessibilityState
        .selected,
    ).toBe(true);
    // No segment is selected while Comparaison is.
    expect(
      screen.queryByRole('button', { name: 'Gauche', selected: true }),
    ).toBeNull();
  });

  test('picking a segment again leaves Comparaison', async () => {
    await renderSummaries(
      story({
        summaries: { gauche: ['Bullet gauche'] },
        differences: ['A', 'B'],
      }),
    );
    await openComparaison();
    await fireEvent.press(screen.getByText('Gauche'));
    expect(screen.getByText('Bullet gauche')).toBeTruthy();
    expect(screen.queryByText('A')).toBeNull();
  });

  test('one difference is a paragraph, several are bullets', async () => {
    const one = await renderSummaries(
      story({ summaries: {}, differences: ['Seule différence'] }),
    );
    await openComparaison();
    expect(screen.getByText('Seule différence')).toBeTruthy();
    expect(screen.queryByTestId('bullet-list')).toBeNull();
    await one.unmount();

    await renderSummaries(story({ differences: ['A', 'B'] }));
    await openComparaison();
    expect(screen.getAllByTestId('bullet-item')).toHaveLength(2);
  });

  test('no difference: « Comparaison indisponible. »', async () => {
    await renderSummaries(story({ summaries: { gauche: ['g'] } }));
    await openComparaison();
    expect(screen.getByText('Comparaison indisponible.')).toBeTruthy();
  });

  test('Comparaison alone (no summaries) still shows the section', async () => {
    await renderSummaries(story({ differences: ['A'] }));
    expect(screen.getByTestId('story-prism')).toBeTruthy();
    expect(screen.getByText('Résumé indisponible.')).toBeTruthy();
  });

  test('Android: bullets carry no `listitem` role — it is not an Android role and crashes the mount', async () => {
    const os = Platform.OS;
    Platform.OS = 'android';
    try {
      await renderSummaries(story({ summaries: { gauche: ['un', 'deux'] } }));
      for (const item of screen.getAllByTestId('bullet-item')) {
        expect(item.props.accessibilityRole).toBeUndefined();
      }
      expect(screen.getByTestId('bullet-list').props.accessibilityRole).toBe(
        'list',
      );
    } finally {
      Platform.OS = os;
    }
  });

  test('the attribution appears once', async () => {
    await renderSummaries(
      story({ summaries: { gauche: ['g'] }, differences: ['A', 'B'] }),
    );
    expect(screen.getAllByText('Synthèse générée par Prisme')).toHaveLength(1);
  });
});
