/**
 * Where a tap inside a static page's WebView goes (issue #229) — the
 * pure decision behind `onShouldStartLoadWithRequest`. `pageUrl` is the
 * app-mode URL the WebView loaded: anything in that same document (its
 * anchors, its reload) stays. A link to either static page pushes its
 * native route, anchor dropped; every other URL — Outlet sites,
 * sources, the rest of leprisme.info — opens in the in-app browser, as
 * Articles do.
 */

import { STATIC_PAGE_WEB_URLS, type StaticPageRoute } from '@/data/pages';

export type LinkRoute =
  | { kind: 'stay' }
  | { kind: 'push'; route: StaticPageRoute }
  | { kind: 'browser'; url: string };

/** The URL without its fragment — the document it loads. */
function documentOf(url: string): string {
  const hash = url.indexOf('#');
  return hash === -1 ? url : url.slice(0, hash);
}

export function routeLink(url: string, pageUrl: string): LinkRoute {
  if (documentOf(url) === documentOf(pageUrl)) return { kind: 'stay' };

  const target = new URL(url);
  for (const [route, webUrl] of Object.entries(STATIC_PAGE_WEB_URLS)) {
    const page = new URL(webUrl);
    if (target.origin === page.origin && target.pathname === page.pathname) {
      return { kind: 'push', route: route as StaticPageRoute };
    }
  }
  return { kind: 'browser', url };
}
