import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// docs/adr/README.md, rule "every cited ADR exists": ADRs are deleted when
// their decision is replaced, and a citation left pointing at a deleted
// number sends the reader to a decision that no longer holds. This test
// scans every tracked text file but this one for `ADR-NNNN` (and the
// `ADR-0001/0003` shorthand) and fails on any number with no file in docs/adr/.

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const adrDir = new URL('../../../docs/adr/', import.meta.url);

const TEXT_FILE =
  /\.(md|ts|tsx|astro|mjs|cjs|js|json|css|ya?ml|py|sh|html|txt)$/;

/** The ADR numbers that exist as files in docs/adr/. */
function existingAdrs(): Set<string> {
  return new Set(
    readdirSync(adrDir)
      .map((name) => name.match(/^(\d{4})-/)?.[1])
      .filter((n): n is string => n != null),
  );
}

/** Every ADR number a text cites: `ADR-0001`, and `ADR-0001/0003`. */
function citedAdrs(text: string): string[] {
  const cited: string[] = [];
  for (const match of text.matchAll(/ADR-(\d{4}(?:\/\d{4})*)/g))
    cited.push(...match[1].split('/'));
  return cited;
}

describe('ADR references', () => {
  it('reads plain and slash-shorthand citations', () => {
    expect(citedAdrs('see ADR-9998 and ADR-9997/9996.')).toEqual([
      '9998',
      '9997',
      '9996',
    ]);
  });

  it('every ADR cited in the repository has a file in docs/adr/', () => {
    const adrs = existingAdrs();
    const files = execFileSync('git', ['ls-files'], {
      cwd: repoRoot,
      encoding: 'utf8',
    })
      .split('\n')
      // data/ is the generated archive, not prose that cites ADRs.
      .filter(
        (file) =>
          TEXT_FILE.test(file) &&
          !file.startsWith('data/') &&
          file !== 'packages/domain/src/adr-references.test.ts',
      );
    const dangling: string[] = [];
    for (const file of files) {
      let text: string;
      try {
        text = readFileSync(`${repoRoot}${file}`, 'utf8');
      } catch {
        continue; // tracked but deleted in the working tree
      }
      for (const n of citedAdrs(text))
        if (!adrs.has(n)) dangling.push(`${file}: ADR-${n}`);
    }
    expect([...new Set(dangling)]).toEqual([]);
  });
});
