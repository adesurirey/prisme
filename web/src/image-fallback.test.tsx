// @vitest-environment jsdom
import { fireEvent, render } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';
import StoryImage from './components/StoryImage';
import imageFallbackScript from './image-fallback.js?raw';

/** The script ships verbatim inline in <head> (Base.astro): run as shipped. */
beforeAll(() => {
  new Function(imageFallbackScript)();
});

const image = {
  url: 'https://img.example/dead.jpg',
  credit: 'Le Monde',
  articleUrl: 'https://example.com',
};

describe('image fallback', () => {
  it('hides an Outlet image that fails, leaving the placeholder mark', () => {
    const { container } = render(<StoryImage image={image} />);
    const img = container.querySelector('img')!;
    expect(img.hidden).toBe(false);

    fireEvent.error(img);

    expect(img.hidden).toBe(true);
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('leaves the other images of the page alone', () => {
    const { container } = render(<img src="/logo.png" alt="" />);
    const img = container.querySelector('img')!;

    fireEvent.error(img);

    expect(img.hidden).toBe(false);
  });
});
