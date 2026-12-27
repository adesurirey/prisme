import type { DisplayableImage } from '@prisme/domain';
import PrismeMark from './PrismeMark';

/**
 * The Story image: hotlinked from the Outlet's feed — never stored (ADR-0003),
 * never proxied, optimized or stripped of its referrer (ADR-0046): the exact
 * feed URL, as a plain <img>. It draws only what the image rule allows
 * (displayableImage, or a Story's cover through storyOverview —
 * @prisme/domain), with its Photo credit line as the hover title; nothing
 * displayable draws the placeholder.
 *
 * Static fallback (issue #6): most images are never hydrated, so a dead
 * hotlink cannot be handled in React. The placeholder shape sits behind the
 * image, and an inline script (image-fallback.js, keyed on
 * `data-story-image`) hides the image when it fails to load — the row keeps
 * its form, without the browser's broken-image icon.
 */
export default function StoryImage({
  image,
  className,
  sizes,
  eager,
}: {
  image?: DisplayableImage;
  className?: string;
  sizes?: string;
  /** Hero usage: load without lazy-loading (above the fold). */
  eager?: boolean;
}) {
  const frame = className ?? '';
  if (image == null) {
    return (
      <span
        className={`@container flex items-center justify-center bg-line ${frame}`}
      >
        <PlaceholderMark />
      </span>
    );
  }
  return (
    <span
      className={`@container relative block overflow-hidden bg-line ${frame}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center"
      >
        <PlaceholderMark />
      </span>
      <img
        data-story-image=""
        src={image.url}
        alt=""
        title={image.credit}
        sizes={sizes}
        className="relative h-full w-full object-cover"
        loading={eager ? 'eager' : 'lazy'}
        {...(eager ? { fetchpriority: 'high' } : {})}
      />
    </span>
  );
}

/**
 * The static mark shown while (or after) the hotlinked image fails: the
 * brand P mark (docs/research/logo/recette-finale.md) in the faint token
 * at the triangle's former opacity. Sized in container-query units so the
 * same component reads right from the 96px card thumbnails to the
 * full-width Story hero.
 */
function PlaceholderMark() {
  return (
    <PrismeMark className="h-[14cqw] w-auto text-[var(--faint)] opacity-45" />
  );
}
