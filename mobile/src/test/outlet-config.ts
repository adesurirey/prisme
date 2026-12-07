/**
 * A small, hand-counted Outlet config for the static pages' tests
 * (issue #229): the screens derive every count and label from
 * `@prisme/domain`, so the tests swap the real config for this one and
 * assert known literals — adding an Outlet to the Edition never breaks
 * them. Per Leaning: gauche 2, centre-gauche 2, centre 3, centre-droite
 * 2, droite 4 — 13 Outlets.
 */

import type {
  ExcludedOutlet,
  Leaning,
  OutletConfig,
  Paywall,
} from '@prisme/domain';

function outlet(
  id: string,
  leaning: Leaning,
  overrides: Partial<OutletConfig> = {},
): OutletConfig {
  return {
    id,
    name: `Média ${id}`,
    leaning,
    paywall: 'none' as Paywall,
    site: `https://www.${id}.fr`,
    feeds: { une: `https://www.${id}.fr/rss` },
    reach: {
      value: 1_000_000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    leaningSources: [
      {
        title: `Source A sur ${id}`,
        author: 'Auteur A',
        date: '2026',
        url: `https://source-a.example/${id}`,
        takeaway: `Ce que dit la source A sur ${id}.`,
      },
      {
        title: `Source B sur ${id}`,
        author: 'Auteur B',
        date: '',
        url: `https://source-b.example/${id}`,
        takeaway: `Ce que dit la source B sur ${id}.`,
      },
    ],
    leaningNote: `Note de classement de ${id}.`,
    readership: { evidence: `Audience de ${id}.` },
    feedChecks: [],
    tdm: { reserved: false, checkedAt: '2026-11-06' },
    ...overrides,
  };
}

export const testOutlets: OutletConfig[] = [
  outlet('g1', 'gauche', {
    name: 'Le Quotidien Rouge',
    paywall: 'partial',
    site: 'https://www.quotidien-rouge.fr/',
    readership: {
      evidence: 'ACPM : 12e rang, 3 millions de visites.',
      url: 'https://www.acpm.fr/classements',
    },
    tdm: { reserved: true, checkedAt: '2026-11-06' },
  }),
  outlet('g2', 'gauche'),
  outlet('cg1', 'centre-gauche'),
  outlet('cg2', 'centre-gauche'),
  outlet('c1', 'centre', { paywall: 'full' }),
  outlet('c2', 'centre', { tdm: { reserved: null, checkedAt: '2026-10-16' } }),
  outlet('c3', 'centre'),
  outlet('cd1', 'centre-droite'),
  outlet('cd2', 'centre-droite'),
  outlet('d1', 'droite'),
  outlet('d2', 'droite'),
  outlet('d3', 'droite'),
  outlet('d4', 'droite'),
];

export const testExcludedOutlets: ExcludedOutlet[] = [
  {
    id: 'bloque',
    name: 'Le Bloqué',
    reason: 'Flux 403.',
    publicReason:
      'Le Bloqué bloque nos programmes : nous l’ajouterons plus tard.',
    checkedAt: '2026-11-06',
  },
];

/** The config's verification day, as the classement page dates itself. */
export const TEST_OUTLETS_CHECKED_AT = '2026-11-06';
