import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { outlets } from '@prisme/domain';
import { describe, expect, it } from 'vitest';
import { writeOutletsFile } from './outlets-file.ts';

describe('the Outlets file the pipeline writes', () => {
  it('lists every Outlet in the public shape and never carries the Image permission', async () => {
    const dir = pathToFileURL(
      `${await mkdtemp(path.join(tmpdir(), 'prisme-outlets-'))}/`,
    );
    await writeOutletsFile(dir);
    const text = await readFile(new URL('outlets.json', dir), 'utf8');
    const written = JSON.parse(text) as Record<string, unknown>[];

    expect(written.map((o) => o.id)).toEqual(outlets.map((o) => o.id));
    for (const outlet of written)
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
    // Nothing of the record survives in any form, not even a note.
    expect(text).not.toContain('imagePermission');
    for (const outlet of outlets) {
      if (outlet.imagePermission.note)
        expect(text).not.toContain(outlet.imagePermission.note);
    }
  });
});
