/*
 * App mode (issue #229): the mobile app renders the static pages in a
 * WebView at `?app=1`, under its own native chrome. Inlined verbatim in
 * <head> (Base.astro) so it runs before first paint — no flash of the
 * site's chrome. It marks <html data-app>; global.css hides the
 * [data-app-hidden] chrome and pads the page by the app's clearances
 * (`inset-top`, `inset-bottom`, in px), which clear its floating pills
 * and the home indicator. The web owns what app mode hides; the app
 * only knows this URL contract, which it builds in
 * mobile/src/data/pages.ts (`appModeUrl`): change both sides together.
 */
try {
  const params = new URLSearchParams(location.search);
  if (params.get('app') === '1') {
    const root = document.documentElement;
    root.setAttribute('data-app', '');
    for (const side of ['top', 'bottom']) {
      const px = Number(params.get(`inset-${side}`));
      if (px > 0) root.style.setProperty(`--app-inset-${side}`, `${px}px`);
    }
  }
} catch {}
