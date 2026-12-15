import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ImagePolicy } from './index.ts';
import {
  excludedOutlets,
  type ImagePermission,
  OUTLETS_CHECKED_AT,
  type OutletConfig,
  outlets,
  publicOutlets,
} from './outlets.ts';

/**
 * The Outlet config is the source of truth for the pipeline and for
 * /pourquoi-ce-classement (issue #2), so its evidence rules are enforced here:
 * every Leaning is backed by cited sources, every feed by a verification.
 */
describe('outlet config', () => {
  it('has unique, kebab-case ids (and excluded ids never overlap)', () => {
    const ids = outlets.map((outlet) => outlet.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    for (const excluded of excludedOutlets)
      expect(ids).not.toContain(excluded.id);
  });

  it('dates every Outlet TDM probe from the single OUTLETS_CHECKED_AT day', () => {
    // One fact, one home: every Outlet's TDM verification stamp is the
    // same day, and the classement page's « Mis à jour le » reads that
    // constant — a stray literal here would silently desynchronize the
    // page's freshness stamp. Excluded outlets are exempt on purpose:
    // each exclusion keeps its own per-exclusion verified date.
    const stamped = outlets.map((outlet) => outlet.tdm.checkedAt);
    expect(stamped.length).toBeGreaterThan(0);
    for (const checkedAt of stamped)
      expect(checkedAt, checkedAt).toBe(OUTLETS_CHECKED_AT);
  });

  it('gives every excluded Outlet a plain-French reader reason', () => {
    for (const excluded of excludedOutlets) {
      expect(excluded.publicReason.trim(), excluded.id).not.toBe('');
      // No technical jargon or anglicisms in the reader-facing reason.
      for (const banned of [
        'RSS',
        'flux',
        'IP',
        'CI',
        'WAF',
        '403',
        '405',
        'issue',
      ])
        expect(excluded.publicReason.toLowerCase(), excluded.id).not.toContain(
          banned.toLowerCase(),
        );
    }
  });

  it('gives every Outlet a Leaning backed by at least 2 cited sources', () => {
    for (const outlet of outlets) {
      expect(outlet.leaningSources.length, outlet.id).toBeGreaterThanOrEqual(2);
      for (const source of outlet.leaningSources) {
        expect(source.title, outlet.id).not.toBe('');
        expect(source.author, outlet.id).not.toBe('');
        expect(source.url, outlet.id).toMatch(/^https:\/\//);
        // One-line takeaway, publishable on the French site.
        expect(source.takeaway, outlet.id).not.toBe('');
      }
    }
  });

  it('writes a leaning justification for every Outlet', () => {
    for (const outlet of outlets) {
      expect(outlet.leaningNote.length, outlet.id).toBeGreaterThan(20);
    }
  });

  it('records readership evidence or an inclusion rationale for every Outlet', () => {
    for (const outlet of outlets) {
      expect(outlet.readership.evidence, outlet.id).not.toBe('');
    }
  });

  it('carries one sourced, positive reach figure per Outlet (issue #87)', () => {
    for (const outlet of outlets) {
      const reach = outlet.reach;
      // One comparable unit for the whole Edition: certified or estimated web
      // visits. No circulation/readers/downloads series to weight against.
      expect(reach.unit, outlet.id).toBe('visits');
      expect(reach.value, outlet.id).toBeGreaterThan(0);
      expect(reach.source, outlet.id).not.toBe('');
      // ISO month ('2026-08'), half-year ('2026-S1') or year ('2026').
      expect(reach.asOf, outlet.id).toMatch(/^\d{4}(-\d{2}|(-S\d))?$/);
      // ACPM figures are certified; anything else is an estimate and must be
      // flagged, never silent.
      if (reach.source === 'ACPM') {
        expect(reach.estimated, outlet.id).toBeUndefined();
      } else {
        expect(reach.estimated, outlet.id).toBe(true);
      }
    }
  });

  it('uses exactly the five estimates verified in the reach research (issue #87)', () => {
    // docs/research/reach-figures-issue85.md — nothing invented: these five
    // rows are pinned to the research values. (Blast's Semrush estimate comes
    // from docs/research/outlet-leanings.md and is covered by the flag test
    // above.)
    const estimates: Record<string, number> = {
      'tf1-info': 11_960_000,
      mediapart: 5_500_000,
      'slate-fr': 6_026_098,
      atlantico: 374_450,
      causeur: 315_089,
    };
    for (const outlet of outlets) {
      const expected = estimates[outlet.id];
      if (expected !== undefined) {
        expect(outlet.reach.value, outlet.id).toBe(expected);
        expect(outlet.reach.estimated, outlet.id).toBe(true);
        expect(outlet.reach.unit, outlet.id).toBe('visits');
      }
    }
  });

  it('verifies every declared feed (status, item count, time covered, images)', () => {
    for (const outlet of outlets) {
      const checked = new Set(
        outlet.feedChecks.map((check) => `${check.kind} ${check.url}`),
      );
      if (outlet.feeds.une) {
        expect(checked.has(`une ${outlet.feeds.une}`), outlet.id).toBe(true);
      }
      if (outlet.feeds.latest) {
        expect(checked.has(`latest ${outlet.feeds.latest}`), outlet.id).toBe(
          true,
        );
      }
      expect(outlet.feeds.une ?? outlet.feeds.latest, outlet.id).toBeDefined();
      for (const check of outlet.feedChecks) {
        expect(check.checkedAt, outlet.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(check.items, outlet.id).toBeGreaterThanOrEqual(0);
        expect(check.images, outlet.id).toMatch(/^(none|some|all)$/);
        // Time covered, or why the feed cannot be dated (missing pubDates).
        expect(
          check.covers !== '' || (check.note ?? '') !== '',
          outlet.id,
        ).toBe(true);
      }
    }
  });

  it('gives every Outlet a paywall badge and a dated TDM check', () => {
    for (const outlet of outlets) {
      expect(['none', 'partial', 'full'], outlet.id).toContain(outlet.paywall);
      expect(outlet.tdm.checkedAt, outlet.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      // true = reservation publiée, false = aucune, null = sonde bloquée.
      expect([true, false, null], outlet.id).toContain(outlet.tdm.reserved);
    }
  });

  it('documents every exclusion with a reason and the date checked', () => {
    for (const excluded of excludedOutlets) {
      expect(excluded.reason, excluded.id).not.toBe('');
      expect(excluded.checkedAt, excluded.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('excludes Marianne while its WAF blocks CI egress (ADR-0021)', () => {
    expect(
      outlets.find((outlet) => outlet.id === 'marianne'),
      'marianne leaves the Edition',
    ).toBeUndefined();
    const excluded = excludedOutlets.find(
      (excluded) => excluded.id === 'marianne',
    );
    expect(excluded, 'marianne is excluded with a reason').toBeDefined();
    expect(excluded!.reason).toContain('WAF');
    expect(excluded!.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('adds Challenges (Centre) and L\u2019Opinion (Centre droit) to the Edition (issue #72)', () => {
    const challenges = outlets.find((outlet) => outlet.id === 'challenges');
    expect(challenges, 'challenges enters the Edition').toBeDefined();
    expect(challenges!.leaning).toBe('centre');
    expect(challenges!.paywall).toBe('partial');
    expect(challenges!.feeds.latest).toBe('https://www.challenges.fr/rss.xml');
    const lopinion = outlets.find((outlet) => outlet.id === 'lopinion');
    expect(lopinion, 'lopinion enters the Edition').toBeDefined();
    expect(lopinion!.leaning).toBe('centre-droite');
    expect(lopinion!.feeds.latest).toBe('https://www.lopinion.fr/index.rss');
    for (const outlet of [challenges!, lopinion!]) {
      expect(outlet.feedChecks[0]!.checkedAt).toBe(OUTLETS_CHECKED_AT);
      expect(excludedOutlets.map((excluded) => excluded.id)).not.toContain(
        outlet.id,
      );
    }
    // Challenges publishes a TDM reservation (tdmrep.json redirects to
    // /tdmrep.json, tdm-reservation: 1); L'Opinion publishes none.
    expect(challenges!.tdm.reserved).toBe(true);
    expect(lopinion!.tdm.reserved).toBe(false);
  });

  it('adds Slate.fr (Centre gauche) to the Edition (issue #73)', () => {
    const slate = outlets.find((outlet) => outlet.id === 'slate-fr');
    expect(slate, 'slate-fr enters the Edition').toBeDefined();
    expect(slate!.name).toBe('Slate.fr');
    expect(slate!.leaning).toBe('centre-gauche');
    expect(slate!.paywall).toBe('none');
    expect(slate!.feeds.latest).toBe('https://slate.fr/rss.xml');
    expect(slate!.feedChecks[0]!.checkedAt).toBe(OUTLETS_CHECKED_AT);
    expect(slate!.feedChecks[0]!.status).toBe(200);
    expect(slate!.tdm.reserved).toBe(false);
    // Audience argument consigné sur #73 : podcasts certifiés ACPM (1er
    // groupe), aucune certification site — inclusion retenue malgré tout.
    expect(slate!.readership.evidence).toMatch(/podcasts/);
    expect(excludedOutlets.map((excluded) => excluded.id)).not.toContain(
      'slate-fr',
    );
  });

  it('adds Blast (Gauche) to the Edition (issue #71)', () => {
    const blast = outlets.find((outlet) => outlet.id === 'blast');
    expect(blast, 'blast enters the Edition').toBeDefined();
    expect(blast!.name).toBe('Blast');
    expect(blast!.leaning).toBe('gauche');
    expect(blast!.paywall).toBe('none');
    // The SPA references no feed in its HTML: feeds live on the api. subdomain
    // (initial audit of #71 probed www.blast-info.fr in vain). Articles feed
    // only — the emissions feed is out of scope.
    expect(blast!.feeds.latest).toBe(
      'https://api.blast-info.fr/rss_articles.xml',
    );
    expect(blast!.feedChecks[0]!.checkedAt).toBe(OUTLETS_CHECKED_AT);
    expect(blast!.feedChecks[0]!.status).toBe(200);
    expect(blast!.tdm.reserved).toBe(false);
    // Audience argument consigné sur #71 : no ACPM certification — sworn
    // Senate testimony (33 625 paying subscribers) plus Semrush estimates,
    // same calibre as Atlantico. Réserve écrite : auto-déclared figures.
    expect(blast!.readership.evidence).toMatch(/serment/);
    expect(excludedOutlets.map((excluded) => excluded.id)).not.toContain(
      'blast',
    );
  });

  it('keeps the research doc in sync with the config count and ids', () => {
    // The « À ce jour, N médias » line of the research doc is the published
    // perimeter count: it must track the typed config, not drift from it.
    const doc = readFileSync(
      new URL('../../../docs/research/outlet-leanings.md', import.meta.url),
      'utf8',
    );
    const count = doc.match(/À ce jour, \*\*(\d+) médias\*\*/);
    expect(count, 'the doc states the perimeter count').not.toBeNull();
    expect(Number(count![1])).toBe(outlets.length);
    for (const outlet of outlets)
      expect(doc, outlet.id).toContain(`### ${outlet.name} `);
  });

  it('splits the former Centre fold onto the five-band scale (issue #46)', () => {
    // Mechanical FrIdéo mapping: center-left → centre-gauche, center-right →
    // centre-droite; pure-centre and hors-panel Outlets stay put.
    const placements: Record<string, OutletConfig['leaning']> = {
      'le-monde': 'centre-gauche',
      franceinfo: 'centre-gauche',
      '20-minutes': 'centre-gauche',
      'tf1-info': 'centre-droite',
      'le-point': 'centre-droite',
      'courrier-international': 'centre',
      'europe-1': 'droite',
    };
    for (const [id, leaning] of Object.entries(placements)) {
      const outlet = outlets.find((o) => o.id === id);
      expect(outlet, `${id} stays in the Edition`).toBeDefined();
      expect(outlet!.leaning, id).toBe(leaning);
    }
  });

  it('publishes only the public Outlet shape in data/outlets.json', () => {
    for (const outlet of publicOutlets()) {
      expect(Object.keys(outlet).sort()).toEqual([
        'feeds',
        'id',
        'imagePolicy',
        'leaning',
        'name',
        'paywall',
        'reach',
        'site',
      ]);
    }
  });

  it("publishes each Outlet's image policy as configured (ADR-0046)", () => {
    // The site and the app apply the policy from the published file, so it
    // carries the switch and the list exactly as the config sets them.
    const published = new Map(publicOutlets().map((o) => [o.id, o]));
    for (const outlet of outlets) {
      expect(published.get(outlet.id)!.imagePolicy, outlet.id).toEqual(
        outlet.imagePolicy,
      );
      expect(Object.keys(outlet.imagePolicy).sort(), outlet.id).toEqual([
        'display',
        'withdrawn',
      ]);
      expect(['shown', 'hidden'], outlet.id).toContain(
        outlet.imagePolicy.display,
      );
    }
  });

  it('withdraws images by exact absolute https URL, each once per Outlet (ADR-0046)', () => {
    // The rule proves it bites, then holds on the config.
    expect(
      withdrawnUrlProblems([
        'https://img.example.fr/a.jpg',
        'https://img.example.fr/a.jpg',
        'http://img.example.fr/b.jpg',
        '/images/c.jpg',
        ' https://img.example.fr/d.jpg',
      ]),
    ).toEqual([
      'duplicate: https://img.example.fr/a.jpg',
      'not an absolute https URL: http://img.example.fr/b.jpg',
      'not an absolute https URL: /images/c.jpg',
      'not an absolute https URL:  https://img.example.fr/d.jpg',
    ]);
    for (const { id, imagePolicy } of outlets)
      expect(withdrawnUrlProblems(imagePolicy.withdrawn), id).toEqual([]);
  });

  it('hides the images of a refusing Outlet and never those of a negotiating one (ADR-0046, L.218-4-2)', () => {
    // The rules prove they bite on synthetic records, then hold on the config.
    const record = (
      status: ImagePermission['status'],
      display: ImagePolicy['display'],
      date: string | undefined = '2026-12-15',
    ) => ({
      imagePermission: { status, date },
      imagePolicy: { display, withdrawn: [] },
    });
    expect(permissionProblems(record('refused', 'shown'))).toEqual([
      'refused: the Outlet images must be hidden',
    ]);
    expect(permissionProblems(record('refused', 'hidden'))).toEqual([]);
    expect(permissionProblems(record('negotiating', 'hidden'))).toEqual([
      'negotiating: the Outlet images must not be hidden (L.218-4-2)',
    ]);
    expect(permissionProblems(record('negotiating', 'shown'))).toEqual([]);
    // Withdrawing a single URL stays allowed while negotiating: it is the
    // photographer's own claim, not a reduction aimed at the Outlet.
    expect(
      permissionProblems({
        imagePermission: { status: 'negotiating', date: '2026-12-15' },
        imagePolicy: {
          display: 'shown',
          withdrawn: ['https://img.example.fr/a.jpg'],
        },
      }),
    ).toEqual([]);
    for (const status of ['requested', 'granted'] as const)
      for (const display of ['shown', 'hidden'] as const)
        expect(permissionProblems(record(status, display))).toEqual([]);

    for (const outlet of outlets)
      expect(permissionProblems(outlet), outlet.id).toEqual([]);
  });

  it('dates every Image permission status but not-asked, with a real ISO date (ADR-0046)', () => {
    const undated = permissionProblems({
      imagePermission: { status: 'requested' },
      imagePolicy: { display: 'shown', withdrawn: [] },
    });
    expect(undated).toEqual(['requested: no ISO date']);
    for (const date of ['15/12/2026', '2026-12-5', '2026-13-01', '2026-02-30'])
      expect(
        permissionProblems({
          imagePermission: { status: 'granted', date },
          imagePolicy: { display: 'shown', withdrawn: [] },
        }),
        date,
      ).toEqual(['granted: no ISO date']);
    expect(
      permissionProblems({
        imagePermission: { status: 'not-asked' },
        imagePolicy: { display: 'shown', withdrawn: [] },
      }),
    ).toEqual([]);

    for (const outlet of outlets) {
      const { status, date } = outlet.imagePermission;
      expect(
        ['not-asked', 'requested', 'negotiating', 'granted', 'refused'],
        outlet.id,
      ).toContain(status);
      if (status !== 'not-asked')
        expect(date, `${outlet.id} (${status})`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('keeps the Image permission note a short reference, not correspondence (ADR-0046)', () => {
    for (const { id, imagePermission } of outlets)
      if (imagePermission.note !== undefined) {
        expect(imagePermission.note, id).not.toBe('');
        expect(imagePermission.note!.length, id).toBeLessThanOrEqual(120);
        expect(imagePermission.note, id).not.toMatch(/[\n@]/);
      }
  });

  it('never publishes the Image permission record in the public Outlet shape (ADR-0046)', () => {
    // Every status and a note, on a copy of the config: whatever the editor
    // records, none of it reaches the published shape or its JSON.
    const secret = 'échange avec la direction juridique, réf. SECRET-245';
    const statuses = [
      'not-asked',
      'requested',
      'negotiating',
      'granted',
      'refused',
    ] as const;
    const recorded = outlets.map((outlet, i) => ({
      ...outlet,
      imagePermission: {
        status: statuses[i % statuses.length]!,
        date: '2026-12-15',
        note: secret,
      },
    }));
    for (const outlet of publicOutlets(recorded)) {
      expect('imagePermission' in outlet).toBe(false);
    }
    const json = JSON.stringify(publicOutlets(recorded));
    expect(json).not.toContain('imagePermission');
    expect(json).not.toContain('SECRET-245');
    expect(JSON.stringify(publicOutlets())).not.toContain('imagePermission');
  });

  it('gives every public Outlet a positive Reach with unit and source (issue #89)', () => {
    for (const outlet of publicOutlets()) {
      expect(outlet.reach.value, outlet.id).toBeGreaterThan(0);
      expect(outlet.reach.unit, outlet.id).toBe('visits');
      expect(outlet.reach.source, outlet.id).not.toBe('');
      expect(outlet.reach.asOf, outlet.id).not.toBe('');
    }
  });

  it('adds Atlantico and Causeur (Droite) to the Edition (issue #80)', () => {
    const atlantico = outlets.find((outlet) => outlet.id === 'atlantico');
    expect(atlantico, 'atlantico enters the Edition').toBeDefined();
    expect(atlantico!.name).toBe('Atlantico');
    expect(atlantico!.leaning).toBe('droite');
    expect(atlantico!.paywall).toBe('partial');
    // The general news feed lives on the rss. subdomain (declared in the site
    // HTML); the usual /rss and /feed paths 404.
    expect(atlantico!.feeds.latest).toBe('https://rss.atlantico.fr');
    expect(atlantico!.feedChecks[0]!.checkedAt).toBe(OUTLETS_CHECKED_AT);
    expect(atlantico!.feedChecks[0]!.status).toBe(200);
    expect(atlantico!.feedChecks[0]!.images).toBe('all');
    expect(atlantico!.tdm.reserved).toBe(false);
    // Audience argument consigné sur #80 : no ACPM certification — Semrush
    // estimate only (~360k visits/month, same calibre as Blast). Réserve
    // écrite: non-certified estimate.
    expect(atlantico!.readership.evidence).toMatch(/Semrush/);
    const causeur = outlets.find((outlet) => outlet.id === 'causeur');
    expect(causeur, 'causeur enters the Edition').toBeDefined();
    expect(causeur!.name).toBe('Causeur');
    // FrIdéo bands Causeur « extrême droite »: the five-band rule maps it to
    // Droite, as for Valeurs actuelles.
    expect(causeur!.leaning).toBe('droite');
    expect(causeur!.paywall).toBe('partial');
    expect(causeur!.feeds.latest).toBe('https://www.causeur.fr/feed');
    expect(causeur!.feedChecks[0]!.checkedAt).toBe(OUTLETS_CHECKED_AT);
    expect(causeur!.feedChecks[0]!.status).toBe(200);
    expect(causeur!.feedChecks[0]!.images).toBe('none');
    expect(causeur!.tdm.reserved).toBe(false);
    expect(causeur!.readership.evidence).toMatch(/Semrush/);
    for (const outlet of [atlantico!, causeur!]) {
      expect(outlet.feedChecks[0]!.checkedAt).toBe(OUTLETS_CHECKED_AT);
      expect(excludedOutlets.map((excluded) => excluded.id)).not.toContain(
        outlet.id,
      );
    }
  });

  it('adds Le Monde diplomatique (Gauche) to the Edition (issue #166)', () => {
    const diplo = outlets.find((outlet) => outlet.id === 'monde-diplomatique');
    expect(diplo, 'the Diplo enters the Edition').toBeDefined();
    expect(diplo!.name).toBe('Le Monde diplomatique');
    // Hors panel FrIdéo: the placement rests on the other sources (Wikipédia,
    // MBFC « Left »), with Lucide's « Centre-gauche » written as disagreement.
    expect(diplo!.leaning).toBe('gauche');
    expect(diplo!.paywall).toBe('partial');
    // The site's only feed (SPIP): dates come as dc:date — the parser learned
    // that field in the companion fix(pipeline) commit.
    expect(diplo!.feeds.latest).toBe('https://www.monde-diplomatique.fr/rss/');
    expect(diplo!.feedChecks[0]!.checkedAt).toBe(OUTLETS_CHECKED_AT);
    expect(diplo!.feedChecks[0]!.status).toBe(200);
    expect(diplo!.feedChecks[0]!.images).toBe('none');
    expect(diplo!.tdm.reserved).toBe(false);
    // Audience argument consigné sur #166 : both print and web are ACPM
    // certified — 137 541 ex. France payée (DSH 2025-2026) and a unified web
    // certificate (478 865 visits, September 2026). No estimate needed.
    expect(diplo!.reach.source).toBe('ACPM');
    expect(diplo!.reach.value).toBe(478_865);
    expect(diplo!.reach.estimated).toBeUndefined();
    expect(excludedOutlets.map((excluded) => excluded.id)).not.toContain(
      'monde-diplomatique',
    );
  });
});

/**
 * The config evidence rules for withdrawn image URLs (ADR-0046): the image
 * rule compares URLs byte for byte with the feed's, so a relative, http,
 * padded or repeated entry is a mistake — at best it withdraws nothing.
 */
function withdrawnUrlProblems(withdrawn: string[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const url of withdrawn) {
    if (seen.has(url)) problems.push(`duplicate: ${url}`);
    seen.add(url);
    if (!/^https:\/\/[^\s/]+\/?\S*$/.test(url))
      problems.push(`not an absolute https URL: ${url}`);
  }
  return problems;
}

/** The evidence rules tying an Outlet's Image permission to its image policy
 *  (issue #245): a refusal hides the images, a negotiation must not
 *  (art. L.218-4-2 CPI), and every status but `not-asked` is dated. */
function permissionProblems(
  outlet: Pick<OutletConfig, 'imagePermission' | 'imagePolicy'>,
): string[] {
  const { status, date } = outlet.imagePermission;
  const problems: string[] = [];
  if (status === 'refused' && outlet.imagePolicy.display !== 'hidden')
    problems.push('refused: the Outlet images must be hidden');
  if (status === 'negotiating' && outlet.imagePolicy.display === 'hidden')
    problems.push(
      'negotiating: the Outlet images must not be hidden (L.218-4-2)',
    );
  if (status !== 'not-asked' && !isIsoDate(date))
    problems.push(`${status}: no ISO date`);
  return problems;
}

function isIsoDate(value: string | undefined): boolean {
  if (value === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}
