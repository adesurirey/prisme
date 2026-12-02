/**
 * What a Story card says aloud (issues #211, #212): the web meta's
 * aria-label turned into one accessibility label, shared by the list
 * card and the hero so the two never drift. The Blindspot sentence — a
 * hover tooltip on the web — is spoken here, as the pills are not
 * separately tappable.
 */

import {
  blindspots,
  type CoverageGroup,
  coverageOrder,
  LEANING_LABELS,
} from '@prisme/domain';

import { blindspotHint } from './BlindspotPill';
import { mediaCount } from './CoverageMeta';

/** The spoken coverage — its breakdown comma-separated for speech. The
 *  Couverture always: the default meaning never silently changes with
 *  the mode. */
export function coverageLabel(
  counts: Record<CoverageGroup, number>,
  reporting: number,
  totalOutlets: number,
): string {
  const breakdown = coverageOrder
    .map((group) => `${counts[group]} ${LEANING_LABELS[group].toLowerCase()}`)
    .join(', ');
  return `Couverture : ${mediaCount(reporting)} sur ${totalOutlets} — ${breakdown}`;
}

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
