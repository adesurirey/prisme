/**
 * Photo credit: the unfolding "i" badge. A native <details>/<summary> —
 * no hydration, so it works on click, touch and keyboard with zero JS.
 * Closed: a small frosted "i" glyph in the top-right corner. Open: the
 * badge unfolds into the credit pill.
 *
 * The credit is the Photo credit line of the image rule
 * (displayableImage in @prisme/domain): « <credit>, via <Outlet> ».
 *
 * Used by the Story page hero only (ImageCredit.astro wraps this): the
 * Edition's lists — hero and cards — carry no credit.
 *
 * Sizing and touch targets: the visible pill is 24px; the summary adds
 * transparent padding (with matching negative margins, so the layout does
 * not move) that stretches the tappable zone to 44px — Apple HIG's
 * touch-target size.
 *
 * Positioning: absolute top-right of the nearest positioned ancestor —
 * callers keep it OUT of the card's link (stretched-link pattern or a
 * positioned sibling) so toggling the badge never triggers navigation.
 */
const PILL =
  'flex items-center gap-0.5 rounded-full bg-white/55 text-current backdrop-blur-sm transition-colors hover:bg-white/80 dark:bg-black/35 dark:hover:bg-black/50';

export default function ImageCredit({
  credit,
}: {
  /** The Photo credit line, e.g. « Le Monde ». */
  credit: string;
}) {
  return (
    <details className="group pointer-events-auto absolute top-2 right-2 z-10">
      <summary
        className="flex max-w-[calc(100vw-2.5rem)] cursor-pointer list-none items-center rounded-full p-2.5 -m-2.5 text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] dark:text-white dark:focus-visible:outline-white [&::-webkit-details-marker]:hidden"
        aria-label={creditLabel(credit)}
      >
        <span className={PILL}>
          <span className="flex h-6 w-6 shrink-0 items-center justify-center text-current">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              className="h-[15px] w-[15px]"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9"></circle>
              <path d="M12 11v5"></path>
              <path d="M12 7.5h.01"></path>
            </svg>
          </span>
          <span className="hidden whitespace-nowrap pr-3 text-[13px] font-normal tracking-normal text-current group-open:block">
            {credit}
          </span>
        </span>
      </summary>
    </details>
  );
}

/** The spoken name: « Crédit photo : Le Monde » for the credit line
 *  « Le Monde » — the line shows no label, the screen reader needs one. */
function creditLabel(credit: string): string {
  return `Crédit photo : ${credit}`;
}
