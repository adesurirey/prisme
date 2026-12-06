import { defaultGroup, isWideLayout, summaryBullets } from './prism';

const covered = { gauche: 2, centre: 1, droite: 1 };

describe('the default Résumés tab (issue #222, the web’s rule)', () => {
  test('Centre when it has a summary', () => {
    expect(
      defaultGroup(covered, { gauche: ['g'], centre: ['c'], droite: ['d'] }),
    ).toBe('centre');
  });

  test('without a centre summary: the first group with coverage', () => {
    expect(defaultGroup(covered, { gauche: ['g'] })).toBe('gauche');
    expect(
      defaultGroup({ gauche: 0, centre: 0, droite: 2 }, { droite: ['d'] }),
    ).toBe('droite');
    // An empty centre list is no summary.
    expect(
      defaultGroup({ gauche: 0, centre: 1, droite: 2 }, { centre: [] }),
    ).toBe('centre');
    expect(
      defaultGroup({ gauche: 0, centre: 0, droite: 2 }, { centre: [] }),
    ).toBe('droite');
  });

  test('no coverage at all: Gauche', () => {
    expect(defaultGroup({ gauche: 0, centre: 0, droite: 0 }, undefined)).toBe(
      'gauche',
    );
  });
});

test('empty or missing bullets read as none', () => {
  expect(summaryBullets({ gauche: [] }, 'gauche')).toBeUndefined();
  expect(summaryBullets(undefined, 'gauche')).toBeUndefined();
  expect(summaryBullets({ gauche: ['a'] }, 'gauche')).toEqual(['a']);
});

test('the control and the Comparaison button share a row from the web’s sm breakpoint', () => {
  expect(isWideLayout(393)).toBe(false);
  expect(isWideLayout(639)).toBe(false);
  expect(isWideLayout(640)).toBe(true);
  expect(isWideLayout(820)).toBe(true);
});
