import { describe, expect, it } from 'vitest';
import { publicOutlets } from './outlets.ts';
import { parseOutletsFile } from './outlets-file.ts';

/**
 * The published Outlets file (outlets-file.ts): what the site build reads
 * the image policy from. A file it cannot read fails the build, loudly.
 */

const published = () =>
  JSON.parse(JSON.stringify(publicOutlets())) as Record<string, unknown>[];

describe('parseOutletsFile', () => {
  it('reads the file the pipeline writes, unchanged', () => {
    expect(parseOutletsFile(published())).toEqual(publicOutlets());
  });

  it('reads a hidden Outlet and its withdrawn URLs', () => {
    const raw = published();
    raw[0]!.imagePolicy = {
      display: 'hidden',
      withdrawn: ['https://img.example.fr/a.jpg'],
    };
    expect(parseOutletsFile(raw)[0]!.imagePolicy).toEqual({
      display: 'hidden',
      withdrawn: ['https://img.example.fr/a.jpg'],
    });
  });

  it('throws on a file that is not a list', () => {
    expect(() => parseOutletsFile({})).toThrow(/not an array/);
  });

  it('throws, naming the Outlet, when the image policy is missing', () => {
    const raw = published();
    delete raw[0]!.imagePolicy;
    expect(() => parseOutletsFile(raw)).toThrow(
      `outlets.json (${raw[0]!.id}).imagePolicy: invalid`,
    );
  });

  it('throws on an unknown display value', () => {
    const raw = published();
    raw[1]!.imagePolicy = { display: 'blurred', withdrawn: [] };
    expect(() => parseOutletsFile(raw)).toThrow(/imagePolicy\.display/);
  });

  it('throws on a withdrawn list that is not a list of URLs', () => {
    const raw = published();
    raw[1]!.imagePolicy = { display: 'shown', withdrawn: 'https://x.fr/a.jpg' };
    expect(() => parseOutletsFile(raw)).toThrow(/imagePolicy\.withdrawn/);
    raw[1]!.imagePolicy = { display: 'shown', withdrawn: [42] };
    expect(() => parseOutletsFile(raw)).toThrow(/imagePolicy\.withdrawn/);
  });

  it('throws on a broken identity field', () => {
    const raw = published();
    raw[2]!.leaning = 'extrême-centre';
    expect(() => parseOutletsFile(raw)).toThrow(/\.leaning: invalid/);
  });
});
