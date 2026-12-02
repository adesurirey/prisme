import { describe, expect, it } from 'vitest';
import { frenchTypography } from './french-typography.ts';

describe('frenchTypography', () => {
  it('puts a narrow no-break space before ; ? !', () => {
    expect(frenchTypography('Vraiment?')).toBe('Vraiment\u202F?');
    expect(frenchTypography('Vraiment ?')).toBe('Vraiment\u202F?');
    expect(frenchTypography('Attention !')).toBe('Attention\u202F!');
    expect(frenchTypography('Oui; non')).toBe('Oui\u202F; non');
  });

  it('puts a no-break space before : and inside guillemets', () => {
    expect(frenchTypography('Le bilan: dix morts')).toBe(
      'Le bilan\u00A0: dix morts',
    );
    expect(frenchTypography('Il dit « stop » hier')).toBe(
      'Il dit «\u00A0stop\u00A0» hier',
    );
    expect(frenchTypography('Il dit «stop» hier')).toBe(
      'Il dit «\u00A0stop\u00A0» hier',
    );
  });

  it('binds a whole sentence of high punctuation and guillemets', () => {
    expect(frenchTypography('Classé à gauche : net ; sûr ? oui !')).toBe(
      'Classé à gauche\u00A0: net\u202F; sûr\u202F? oui\u202F!',
    );
    expect(frenchTypography('la zone « gauche »')).toBe(
      'la zone «\u00A0gauche\u00A0»',
    );
  });

  it('spaces only the first mark of a cluster', () => {
    expect(frenchTypography('Quoi?!')).toBe('Quoi\u202F?!');
  });

  it('leaves times and URLs alone', () => {
    expect(frenchTypography('Match à 20:45')).toBe('Match à 20:45');
    expect(frenchTypography('Voir a1%20b')).toBe('Voir a1%20b');
    expect(frenchTypography('Voir https://exemple.fr/a?b=1')).toBe(
      'Voir https://exemple.fr/a?b=1',
    );
  });

  it('glues digit groups and % so they never wrap', () => {
    expect(frenchTypography('70 000 policiers')).toBe('70\u202F000 policiers');
    expect(frenchTypography('1 250 000 euros')).toBe(
      '1\u202F250\u202F000 euros',
    );
    expect(frenchTypography('En 2024 100 morts')).toBe('En 2024 100 morts');
    expect(frenchTypography('Hausse de 42 %')).toBe('Hausse de 42\u202F%');
    expect(frenchTypography('Hausse de 42%')).toBe('Hausse de 42\u202F%');
  });

  it('is idempotent', () => {
    const once = frenchTypography('« 70 000 » morts: «vraiment?» ?! 42%');
    expect(frenchTypography(once)).toBe(once);
  });
});
