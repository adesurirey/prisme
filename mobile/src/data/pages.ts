/**
 * The static pages' public URLs (issue #199) — what their share pills
 * offer. The site's own slugs, trailing slash like the sitemap's: the
 * Classement route (/classement) publishes at the fuller slug the web
 * page carries; Méthode matches its route.
 */

import { ARTIFACT_BASE_URL } from './edition-client';

export const CLASSEMENT_WEB_URL = `${ARTIFACT_BASE_URL}/classement-politique-des-medias/`;

export const METHODE_WEB_URL = `${ARTIFACT_BASE_URL}/methode/`;

/** The app routes that render a static page (issue #229). */
export const STATIC_PAGE_ROUTES = ['/methode', '/classement'] as const;

export type StaticPageRoute = (typeof STATIC_PAGE_ROUTES)[number];

/** Each static page's public URL, by the app route that renders it. */
export const STATIC_PAGE_WEB_URLS: Record<StaticPageRoute, string> = {
  '/methode': METHODE_WEB_URL,
  '/classement': CLASSEMENT_WEB_URL,
};

/**
 * The URL the static-page WebView loads (issue #229): the public page in
 * the web's app mode (`?app=1` — no site chrome), padded by the app's
 * clearances so the content clears the floating pills and the home
 * indicator. Never shared: the share pills offer the plain public URL.
 *
 * The URL contract (`app`, `inset-top`, `inset-bottom`) is read by
 * web/src/app-mode.js: change both sides together.
 */
export function appModeUrl(
  webUrl: string,
  clearance: { top: number; bottom: number },
): string {
  const top = Math.round(clearance.top);
  const bottom = Math.round(clearance.bottom);
  return `${webUrl}?app=1&inset-top=${top}&inset-bottom=${bottom}`;
}
