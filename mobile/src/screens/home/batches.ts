/**
 * The sorts' batches (issue #211): the web's load-more (load-more.ts),
 * turned infinite scroll — 25 Stories first, 25 more each time the list
 * nears its end. The batch mirrors the pipeline's RANKED_CAP, so Top
 * and Brûlant render whole in the first batch; only Nouveau, the one
 * uncapped sort, ever loads more. At exhaustion the footer carries the
 * web's count line.
 */

/** Stories shown before the first near-end threshold. */
export const BATCH_INITIAL = 25;
/** Stories added per near-end threshold. */
export const BATCH_STEP = 25;

/** How many of `total` Stories show after `batches` loads. */
export function visibleCount(total: number, batches: number): number {
  return Math.max(0, Math.min(total, BATCH_INITIAL + batches * BATCH_STEP));
}

/** The footer clock — « 20 h 45 », thin no-break spaces around the h,
 *  Paris time (the web's formatParisClock, docs/brand.md). */
function parisClock(instant: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(new Date(instant))
    .replace(':', '\u202Fh\u202F');
}

/** The web-identical count line: « 60 sujets — dernier point à 14 h 01 ». */
export function countLine(total: number, builtAt: string): string {
  return `${total} sujets — dernier point à ${parisClock(builtAt)}`;
}
