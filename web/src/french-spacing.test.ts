import { describe, expect, it } from 'vitest';

import { frenchSpacing } from './french-spacing';

describe('frenchSpacing', () => {
  it('binds high punctuation to the preceding word', () => {
    expect(frenchSpacing('Classé à gauche : net ; sûr ? oui !')).toBe(
      'Classé à gauche\u00a0: net\u00a0; sûr\u00a0? oui\u00a0!',
    );
  });

  it('binds guillemets to the quoted text', () => {
    expect(frenchSpacing('la zone « gauche »')).toBe(
      'la zone «\u00a0gauche\u00a0»',
    );
  });

  it('leaves unspaced colons alone (times, URLs)', () => {
    expect(frenchSpacing('à 10:30 sur https://x.fr')).toBe(
      'à 10:30 sur https://x.fr',
    );
  });
});
