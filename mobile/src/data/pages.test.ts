import { ARTIFACT_BASE_URL } from './edition-client';
import { appModeUrl, CLASSEMENT_WEB_URL, METHODE_WEB_URL } from './pages';

describe('the static pages’ public URLs (issue #199)', () => {
  test('the Classement page lives at the site’s own slug', () => {
    expect(CLASSEMENT_WEB_URL).toBe(
      'https://leprisme.info/classement-politique-des-medias/',
    );
  });

  test('the Méthode page lives at /methode/', () => {
    expect(METHODE_WEB_URL).toBe('https://leprisme.info/methode/');
  });

  test('both hang off the artifact root', () => {
    expect(CLASSEMENT_WEB_URL.startsWith(ARTIFACT_BASE_URL)).toBe(true);
    expect(METHODE_WEB_URL.startsWith(ARTIFACT_BASE_URL)).toBe(true);
  });
});

describe('the app-mode URL the WebView loads (issue #229)', () => {
  test('flags app mode and carries the clearances, in whole points', () => {
    expect(appModeUrl(METHODE_WEB_URL, { top: 110.67, bottom: 34 })).toBe(
      'https://leprisme.info/methode/?app=1&inset-top=111&inset-bottom=34',
    );
  });
});
