import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  geminiTitlePassModel,
  parseTitleResponse,
  TITLE_PASS_SCHEMA,
  titlePassPrompt,
} from './title-pass.ts';

describe('titlePassPrompt', () => {
  const input = {
    births: [
      {
        key: 'k1',
        headlines: ['Un tireur fait plusieurs victimes', 'Deuxième titre'],
        episode: { title: 'Épisode précédent', storyDay: '2026-10-16' },
      },
      { key: 'k2', headlines: ['Autre fait'] },
    ],
    updates: [
      {
        storyId: 's1',
        title: 'Titre actuel',
        founding: { headline: 'Titre fondateur', day: '2026-10-06' },
        headlines: ['Titre actuel', 'Ancien titre'],
      },
    ],
  };

  it('lists births with their headlines and the previous episode, updates with their history', () => {
    const prompt = titlePassPrompt(input);
    expect(prompt).toContain(
      '- [k1] (poursuit le sujet « Épisode précédent » — épisode « Épisode précédent », 2026-10-16)',
    );
    expect(prompt).toContain('  - Un tireur fait plusieurs victimes');
    expect(prompt).toContain('- [k2]');
    expect(prompt).toContain('- [s1] Titre actuel : « Titre actuel »');
    expect(prompt).toContain(
      '  Événement fondateur (2026-10-06) : « Titre fondateur »',
    );
    expect(prompt).toContain('  - Ancien titre');
  });

  it('omits the birth and update sections when empty', () => {
    const prompt = titlePassPrompt({ births: [], updates: [] });
    expect(prompt).not.toContain('Stories qui naissent');
    expect(prompt).not.toContain('Stories qui ont gagné');
  });

  it('pins symmetric qualification fidelity (ADR-0023)', () => {
    const prompt = titlePassPrompt(input);
    expect(prompt).toContain(
      "n'utilise aucun mot de qualification qu'aucun titre source n'emploie",
    );
    expect(prompt).toContain("n'écris pas « attentat »");
    expect(prompt).toContain(
      "n'affaiblis pas la qualification que les sources partagent",
    );
  });

  it('pins the content rule: facts from the group, structure never (ADR-0023)', () => {
    const prompt = titlePassPrompt(input);
    expect(prompt).toContain(
      'ce que plusieurs titres affirment doit apparaître dans le titre',
    );
    expect(prompt).toContain("Un titre neutre n'est pas un titre vague");
    expect(prompt).toContain('noms propres compris');
  });

  it('pins the style rule (ADR-0023)', () => {
    const prompt = titlePassPrompt(input);
    expect(prompt).toContain('- Style du titre : un acteur nommé');
    expect(prompt).toContain(
      'la neutralité porte sur la position, pas sur la forme',
    );
  });

  it('pins the episode rule (ADR-0023)', () => {
    const prompt = titlePassPrompt(input);
    expect(prompt).toContain(
      "le lecteur qui a lu l'épisode précédent doit comprendre, depuis le titre seul, ce qui a changé",
    );
  });

  it('pins the retitle guard: only gaining Stories, only a better title (ADR-0023)', () => {
    const prompt = titlePassPrompt(input);
    expect(prompt).toContain(
      'uniquement pour les stories qui ont gagné des articles',
    );
    expect(prompt).toContain('uniquement si un meilleur titre existe');
  });

  it('pins the founding-anchor rule for retitles (ADR-0023): the title names the event, not its latest development', () => {
    const prompt = titlePassPrompt(input);
    expect(prompt).toContain(
      "le titre actuel nomme l'événement qui a fondé la story",
    );
    expect(prompt).toContain('il en reste le sujet');
    expect(prompt).toContain('ne remplace pas cet événement');
    expect(prompt).toContain('au plus il le complète après deux points');
    expect(prompt).toContain("contredit par l'ensemble des titres");
  });

  it('has no length rule at all (ADR-0023: absent guidelines, the model infers)', () => {
    const prompt = titlePassPrompt(input);
    expect(prompt).not.toContain('110 caractères');
    expect(prompt).not.toContain('limite de longueur');
    expect(prompt).not.toContain('caractères');
  });

  it('schema requires both arrays', () => {
    expect(TITLE_PASS_SCHEMA.required).toEqual(['titles', 'titleUpdates']);
  });
});

describe('parseTitleResponse', () => {
  it('parses a well-formed answer', () => {
    const parsed = parseTitleResponse(
      JSON.stringify({
        titles: [
          { key: 'k1', title: 'Le Sénat adopte le budget' },
          { key: 'k2', title: 'Une fusillade fait quatre morts' },
        ],
        titleUpdates: [{ storyId: 's1', title: 'Meilleur titre' }],
      }),
    );
    expect(parsed!.titles).toEqual([
      { key: 'k1', title: 'Le Sénat adopte le budget' },
      { key: 'k2', title: 'Une fusillade fait quatre morts' },
    ]);
    expect(parsed!.titleUpdates).toEqual([
      { storyId: 's1', title: 'Meilleur titre' },
    ]);
  });

  it('returns null for non-JSON text', () => {
    expect(parseTitleResponse('not json at all')).toBeNull();
  });

  it('returns null when a required array is missing', () => {
    expect(parseTitleResponse(JSON.stringify({ titles: [] }))).toBeNull();
    expect(parseTitleResponse(JSON.stringify({ titleUpdates: [] }))).toBeNull();
  });

  it('drops entries without a key or a non-empty title', () => {
    const parsed = parseTitleResponse(
      JSON.stringify({
        titles: [
          { key: 'k1', title: 'Titre' },
          { key: 'k2' },
          { key: '', title: 'Titre vide' },
          { title: 'Sans clé' },
          { key: 'k3', title: '   ' },
        ],
        titleUpdates: [
          { storyId: 's1', title: 'Bon titre' },
          { storyId: 's2' },
          { title: 'Sans story' },
        ],
      }),
    );
    expect(parsed!.titles).toEqual([{ key: 'k1', title: 'Titre' }]);
    expect(parsed!.titleUpdates).toEqual([
      { storyId: 's1', title: 'Bon titre' },
    ]);
  });
});

describe('geminiTitlePassModel', () => {
  const sleeps: number[] = [];
  const model = () =>
    geminiTitlePassModel('test-key', async (ms) => {
      sleeps.push(ms);
    });
  const births = [
    { key: 'k1', headlines: ['Un séisme frappe Lima'] },
    { key: 'k2', headlines: ['Grève à la SNCF'] },
  ];
  const updates = [
    { storyId: 's1', title: 'Ancien titre', headlines: ['Budget voté'] },
  ];
  const T1 = { key: 'k1', title: 'Titre un' };
  const T2 = { key: 'k2', title: 'Titre deux' };

  const answer = (titles: unknown[], titleUpdates: unknown[] = []) => ({
    status: 200,
    body: {
      candidates: [
        {
          content: {
            parts: [{ text: JSON.stringify({ titles, titleUpdates }) }],
          },
        },
      ],
    } as unknown,
  });

  /** Serves the responses in order (the last one repeats); returns the
   * prompts sent. */
  function stubFetch(responses: { status: number; body: unknown }[]): string[] {
    const prompts: string[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: { body: string }) => {
      const r = responses[Math.min(prompts.length, responses.length - 1)]!;
      prompts.push(JSON.parse(init.body).contents[0].parts[0].text);
      return new Response(JSON.stringify(r.body), { status: r.status });
    });
    return prompts;
  }

  beforeEach(() => {
    sleeps.length = 0;
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('a complete answer takes one request', async () => {
    const prompts = stubFetch([answer([T1, T2])]);
    const result = await model().title({ births, updates });
    expect(result.titles).toEqual([T1, T2]);
    expect(prompts).toHaveLength(1);
  });

  it('asks again for the missing births only, and keeps the first answer', async () => {
    const update = { storyId: 's1', title: 'Nouveau titre' };
    const prompts = stubFetch([
      answer([T1, { key: 'k-2', title: 'Clé altérée' }], [update]),
      answer([T2]),
    ]);
    const result = await model().title({ births, updates });
    expect(result.titles).toEqual(expect.arrayContaining([T1, T2]));
    expect(result.titleUpdates).toEqual([update]);
    expect(prompts).toHaveLength(2);
    expect(prompts[1]).toContain('[k2]');
    expect(prompts[1]).not.toContain('[k1]');
    expect(prompts[1]).not.toContain('[s1]');
    expect(vi.mocked(console.warn).mock.calls.join('\n')).toMatch(
      /no title for k2 \(unknown keys returned: k-2\)/,
    );
  });

  it('asks again once only: a birth still missing is left to the caller', async () => {
    const prompts = stubFetch([answer([T1])]);
    const result = await model().title({ births, updates: [] });
    expect(result.titles.some((t) => t.key === 'k2')).toBe(false);
    expect(prompts).toHaveLength(2);
  });

  it('a 503 rides out the demand spike on the exponential schedule', async () => {
    const down = { status: 503, body: {} };
    const prompts = stubFetch([down, down, down, answer([T1, T2])]);
    await model().title({ births, updates: [] });
    expect(prompts).toHaveLength(4);
    expect(sleeps).toEqual([5_000, 30_000, 120_000]);
  });

  it('a 503 outlasting the schedule throws, naming the pass', async () => {
    const prompts = stubFetch([{ status: 503, body: {} }]);
    await expect(model().title({ births, updates: [] })).rejects.toThrow(
      'Flash-Lite titles: HTTP 503',
    );
    expect(prompts).toHaveLength(4);
  });

  it('other failures keep their single retry', async () => {
    const quota = stubFetch([{ status: 429, body: {} }]);
    await expect(model().title({ births, updates: [] })).rejects.toThrow(
      'HTTP 429',
    );
    expect(quota).toHaveLength(2);
    expect(sleeps).toEqual([45_000]);

    const broken = stubFetch([{ status: 200, body: {} }]);
    await expect(model().title({ births, updates: [] })).rejects.toThrow(
      'unparseable response after retry',
    );
    expect(broken).toHaveLength(2);

    const denied = stubFetch([{ status: 401, body: {} }]);
    await expect(model().title({ births, updates: [] })).rejects.toThrow(
      'HTTP 401',
    );
    expect(denied).toHaveLength(1);
  });
});
