import type { Outlet, Story } from '@prisme/domain';
import {
  blindspots,
  coverageCounts,
  exposureShares,
  formatStoryAge,
  foundingInstant,
  pickStoryImage,
  reportingOutletIds,
} from '@prisme/domain';
import { withBase } from '../data';
import { storyUrl } from '../story-url';
import BlindspotBadge from './BlindspotBadge';
import CoverageMeta from './CoverageMeta';
import ImageCredit from './ImageCredit';
import StoryImage from './StoryImage';

/**
 * One Story in the Edition index, in ranking order (issue #6: the Edition
 * orders by Outlets currently on the Front page, then Coverage): Section,
 * title, Blindspot badges, the Coverage meta line (compact strip + counted
 * Articles — see CoverageMeta) — one whole-card link
 * to the Story page, where the Articles live, styled like the Story page's
 * Article cards (hover surface, no animation).
 *
 * The root carries data-story-id/data-summarized-at for the client-side
 * per-visitor badge (trending.ts): "Faits nouveaux" when the pipeline's
 * Summaries pass rewrote the Story after the version the reader opened
 * (ADR-0029 as amended by ADR-0031 and ADR-0045). The prerendered HTML has no
 * idea who is reading, so the per-visitor signal is decided in the
 * browser.
 *
 * Link structure: a stretched link (<a> absolute inset-0) makes the
 * whole card navigate while the image column — positioned, painted
 * above the link — carries the photo credit badge (ImageCredit, a
 * native <details>): toggling the badge never triggers navigation.
 */
export default function StoryCard({
  story,
  outlets,
  tail,
}: {
  story: Story;
  outlets: Outlet[];
  /** Load-more tail marker (index.astro): the CSS rule
   * `html.js [data-load-more-tail]` hides the card before first paint,
   * load-more.ts flips `data-revealed` to bring it in. */
  tail?: boolean;
}) {
  const byId = new Map(outlets.map((o) => [o.id, o]));
  const counts = coverageCounts(story.articles, byId);
  const shares = exposureShares(story.articles, byId);
  const reporting = reportingOutletIds(story.articles).size;
  const spots = blindspots(counts);
  const image = pickStoryImage(story, byId);
  const imageOutlet = image && byId.get(image.outletId);
  // The founding instant (ADR-0026): the earliest Article's publication —
  // the timeline anchor every edition's list is read by.
  const founded = foundingInstant(story);
  return (
    <article
      className="group/card relative -mx-5"
      data-story-id={story.id}
      data-summarized-at={story.summarizedAt ?? ''}
      data-load-more-tail={tail ? '' : undefined}
    >
      {/* Stretched link: the whole card navigates. */}
      {/* biome-ignore lint/a11y/useAnchorContent: the link is the card's
          click surface; the accessible name comes from the story title
          the card displays right next to it. */}
      <a
        href={withBase(storyUrl(story))}
        aria-label={story.title}
        className="absolute inset-0 rounded-2xl"
      />
      {/* The per-visitor badge slot ("Faits nouveaux", trending.ts) sits
          on top of the card, above the row — a per-visitor highlight
          deserves the first read, and the thumbnail stays top-aligned
          with the title, never with the badge. The negative margin pulls
          the row up so the title does not drop by a whole card padding.
          Invisible (empty:hidden) until trending.ts appends the
          client-side badge. */}
      <p
        data-trending-slot
        className="empty:hidden px-5 pt-5 -mb-2.5 text-[13px]"
      />
      <div className="flex items-start gap-4 px-5 py-5">
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold sm:text-[18px] leading-snug tracking-[-0.01em] group-hover/card:underline">
            {story.title}
          </h2>
          {/* The Story's age (issue #136, ADR-0029): after the Coverage
              count, no prefix, on every screen size — « 5 min », « 1h »,
              « 2j », from the founding instant, the same label as the
              app's. The static HTML carries the age at build time; the
              page script (story-age-dom.ts) refreshes it on load, since
              an hourly build can be up to an hour stale. */}
          {/* Meta on one row. */}
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted sm:gap-x-3">
            <CoverageMeta
              counts={counts}
              shares={shares}
              reporting={reporting}
              totalOutlets={outlets.length}
            />
            {founded !== undefined && (
              <time
                data-story-age=""
                dateTime={new Date(founded).toISOString()}
                className="whitespace-nowrap text-faint"
              >
                {formatStoryAge(founded)}
              </time>
            )}
          </p>
          {spots.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {spots.map((leaning) => (
                <BlindspotBadge key={leaning} leaning={leaning} />
              ))}
            </div>
          )}
        </div>
        {/* Painted above the stretched link but click-through (the column
            is pointer-events-none): tapping the thumbnail navigates via
            the stretched link; the credit badge re-enables pointer events
            so it toggles without following the card link. Every card has
            a thumbnail: a Story with no image draws StoryImage's Prisme
            mark placeholder, so the column never collapses (no credit
            then — there is no photo to credit). */}
        <div className="pointer-events-none relative shrink-0 self-start">
          <StoryImage
            article={image}
            outlet={imageOutlet}
            className="h-18 w-32 rounded-2xl [corner-shape:squircle]"
            sizes="128px"
          />
          {imageOutlet && <ImageCredit name={imageOutlet.name} compact />}
        </div>
      </div>
    </article>
  );
}
