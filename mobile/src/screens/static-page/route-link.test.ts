import { routeLink } from './route-link';

// The page the WebView loaded: the Méthode page in app mode.
const PAGE =
  'https://leprisme.info/methode/?app=1&inset-top=111&inset-bottom=34';

describe('routeLink — where a tap inside a static page goes (issue #229)', () => {
  test('a same-page anchor stays in the WebView, which scrolls to it', () => {
    expect(
      routeLink(
        'https://leprisme.info/methode/?app=1&inset-top=111&inset-bottom=34#angle-mort',
        PAGE,
      ),
    ).toEqual({ kind: 'stay' });
  });

  test('the page itself stays — the initial load and a reload', () => {
    expect(routeLink(PAGE, PAGE)).toEqual({ kind: 'stay' });
  });

  test('the Classement page pushes the native /classement route', () => {
    expect(
      routeLink('https://leprisme.info/classement-politique-des-medias/', PAGE),
    ).toEqual({ kind: 'push', route: '/classement' });
  });

  test('the Méthode page pushes /methode, its anchor or not', () => {
    const classement =
      'https://leprisme.info/classement-politique-des-medias/?app=1&inset-top=111&inset-bottom=34';
    expect(
      routeLink('https://leprisme.info/methode/#angle-mort', classement),
    ).toEqual({ kind: 'push', route: '/methode' });
    expect(routeLink('https://leprisme.info/methode/', classement)).toEqual({
      kind: 'push',
      route: '/methode',
    });
  });

  test('the Classement page with an anchor pushes /classement too', () => {
    expect(
      routeLink(
        'https://leprisme.info/classement-politique-des-medias/#centre',
        PAGE,
      ),
    ).toEqual({ kind: 'push', route: '/classement' });
  });

  test.each([
    ['an Outlet’s site', 'https://www.lemonde.fr/'],
    ['a source', 'https://www.acpm.fr/Chiffres/Diffusion/La-Presse-Payante'],
    ['another leprisme.info page', 'https://leprisme.info/mentions-legales/'],
    ['the home', 'https://leprisme.info/'],
  ])('%s opens in the in-app browser', (_, url) => {
    expect(routeLink(url, PAGE)).toEqual({ kind: 'browser', url });
  });
});
