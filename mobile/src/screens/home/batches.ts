/**
 * The sorts' batches (issue #211): the web's load-more (load-more.ts),
 * turned infinite scroll — 25 Stories first, 25 more each time the list
 * nears its end. The batch mirrors the pipeline's RANKED_CAP, so Top
 * and Brûlant render whole in the first batch; only Nouveau, the one
 * uncapped sort, ever loads more. Unlike the web, the list ends on its
 * last card: no « N sujets — dernier point à … » count line (dropped
 * in the simulator review; the header's stamp carries the time).
 */

/** Stories shown before the first near-end threshold. */
export const BATCH_INITIAL = 25;
/** Stories added per near-end threshold. */
export const BATCH_STEP = 25;

/** How many of `total` Stories show after `batches` loads. */
export function visibleCount(total: number, batches: number): number {
  return Math.max(0, Math.min(total, BATCH_INITIAL + batches * BATCH_STEP));
}
