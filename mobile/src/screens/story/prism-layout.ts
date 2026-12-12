/**
 * The Résumés section's layout (issue #222), mobile UI only. The
 * Prism's rules — default tab, bullets, « Non couvert par … » — live
 * in @prisme/domain (prism.ts), shared with the web's PrismTabs.
 */

/** The segmented control's and the Comparaison button's shared height. */
export const CONTROL_HEIGHT = 36;

/** The web's `sm:` breakpoint: from here the control and the Comparaison
 *  button share a row instead of stacking. */
export const WIDE_BREAKPOINT = 640;

export function isWideLayout(width: number): boolean {
  return width >= WIDE_BREAKPOINT;
}
