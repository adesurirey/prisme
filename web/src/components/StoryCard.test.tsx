// @vitest-environment jsdom

import type { Outlet, Story } from '@prisme/domain';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import StoryCard from './StoryCard';

const outlets = [
  {
    id: 'le-parisien',
    name: 'Le Parisien',
    leaning: 'centre',
    reach: { value: 1_000_000 },
    imagePolicy: { display: 'shown', withdrawn: [] },
  },
  {
    id: 'liberation',
    name: 'Libération',
    leaning: 'gauche',
    reach: { value: 1_000_000 },
    imagePolicy: { display: 'shown', withdrawn: [] },
  },
] as unknown as Outlet[];

/** A Story whose Articles carry no image: nothing for the cover rule. */
const imageless = {
  id: 's1',
  slug: 'sujet',
  storyDay: '2026-12-02',
  title: 'Un sujet sans image',
  createdAt: '2026-12-02T08:00:00.000Z',
  articles: outlets.map((outlet, index) => ({
    id: `a${index}`,
    outletId: outlet.id,
    headline: 'Titre',
    url: 'https://example.com',
    publishedAt: '2026-12-02T09:00:00.000Z',
    frontPage: false,
    kind: 'news',
  })),
} as unknown as Story;

/** The same Story with a hotlinked image on its first Article. */
const illustrated = {
  ...imageless,
  articles: imageless.articles.map((article, index) =>
    index === 0
      ? { ...article, imageUrl: 'https://img.example/a.jpg' }
      : article,
  ),
} as unknown as Story;

describe('StoryCard', () => {
  it('draws the Prisme mark placeholder when the Story has no image', () => {
    const { container } = render(
      <StoryCard story={imageless} outlets={outlets} />,
    );

    // The thumbnail keeps its place: the mark is the card's only svg.
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('draws no photo credit on the thumbnail, even with an image', () => {
    const { container } = render(
      <StoryCard story={illustrated} outlets={outlets} />,
    );

    expect(container.querySelector('img')).not.toBeNull();
    expect(screen.queryByLabelText(/Crédit photo/)).toBeNull();
  });

  it('draws the placeholder when the only image comes from an Outlet not in the config', () => {
    const excluded = {
      ...illustrated,
      articles: illustrated.articles.map((article, index) =>
        index === 0 ? { ...article, outletId: 'excluded' } : article,
      ),
    } as unknown as Story;
    const { container } = render(
      <StoryCard story={excluded} outlets={outlets} />,
    );

    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg')).not.toBeNull();
  });
});
