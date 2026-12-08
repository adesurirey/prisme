// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import appModeScript from './app-mode.js?raw';

/**
 * App mode (issue #229): the mobile app renders the static pages in a
 * WebView at `?app=1`, with its floating chrome's clearances. The
 * script ships verbatim inline in <head> (Base.astro), so it runs here
 * as shipped, against the page URL the WebView loads.
 */
function loadAt(url: string): HTMLElement {
  window.history.replaceState(null, '', url);
  new Function(appModeScript)();
  return document.documentElement;
}

beforeEach(() => {
  document.documentElement.removeAttribute('data-app');
  document.documentElement.removeAttribute('style');
});

describe('app mode (issue #229)', () => {
  it('marks the page when the app loads it with ?app=1', () => {
    const root = loadAt('/methode/?app=1');

    expect(root.hasAttribute('data-app')).toBe(true);
  });

  it('leaves the normal site unmarked', () => {
    const root = loadAt('/methode/');

    expect(root.hasAttribute('data-app')).toBe(false);
    expect(root.getAttribute('style')).toBeNull();
  });

  it('takes the app’s clearances as CSS insets, in px', () => {
    const root = loadAt('/methode/?app=1&inset-top=111&inset-bottom=34');

    expect(root.style.getPropertyValue('--app-inset-top')).toBe('111px');
    expect(root.style.getPropertyValue('--app-inset-bottom')).toBe('34px');
  });

  it('ignores an inset that is not a number', () => {
    const root = loadAt('/methode/?app=1&inset-top=abc');

    expect(root.hasAttribute('data-app')).toBe(true);
    expect(root.style.getPropertyValue('--app-inset-top')).toBe('');
  });
});
