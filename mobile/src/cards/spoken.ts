/**
 * What a Story card says aloud (issues #211, #212): the web meta's
 * aria-label turned into one accessibility label, shared by the list
 * card and the hero so the two never drift. The Blindspot sentence — a
 * hover tooltip on the web — is spoken here, as the pills are not
 * separately tappable.
 */

import { blindspots, type CoverageGroup, coverageLabel } from '@prisme/domain';

import { blindspotHint } from './BlindspotPill';

/** The compact age read aloud: « 1h » → « il y a 1h ». */
export function spokenAge(age: string): string {
  return age === '' ? '' : `il y a ${age}`;
}

/** The whole card's label: title, age (already spoken, or empty),
 *  coverage, then each Blindspot hint. */
export function storyLabel({
  title,
  age,
  counts,
  reporting,
  totalOutlets,
}: {
  title: string;
  age: string;
  counts: Record<CoverageGroup, number>;
  reporting: number;
  totalOutlets: number;
}): string {
  return [
    title,
    age,
    coverageLabel(counts, reporting, totalOutlets),
    ...blindspots(counts).map(blindspotHint),
  ]
    .filter((part) => part !== '')
    .join('. ');
}
