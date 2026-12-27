/*
 * Dead hotlinks: hide an Outlet image that fails to load, so the
 * placeholder mark StoryImage draws behind it shows alone. Without this,
 * Safari paints its own broken-image icon and outline over the mark.
 * Inlined verbatim in <head> (Base.astro): the listener must exist before
 * the first <img> can fail. `error` does not bubble, hence the capture
 * phase. The image is only hidden, never retried (ADR-0046).
 */
document.addEventListener(
  'error',
  (event) => {
    const target = event.target;
    if (
      target instanceof HTMLImageElement &&
      target.hasAttribute('data-story-image')
    )
      target.hidden = true;
  },
  true,
);
