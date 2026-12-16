# Only once-in-Edition Story pages are indexed

Decided 2026-11-03; every Story kept since 2026-12-17 (issue #258).

## Context

Issue #75 made the end-of-run cleanup delete frozen never-in-Edition
Stories, on the premise that nothing links to them. Ten days later the
sitemap shipped and listed every built page, including those
transients: a never-in-Edition Story page was born into the sitemap and
into `/nouveau/`'s links (noindexed but crawlable, ADR-0028), lived at
most ~72 h (ADR-0027), then 404'd with no redirect. Over the first 35
cleanup runs, ~4–5 URLs died per run, each one a URL the site itself
had advertised to crawlers.

Every Story is now kept for life (ADR-0005). The question this ADR
answers is no longer which pages survive, only which ones search engines
are shown.

## Decision

- **Indexation follows the Edition**: a Story page ships
  `<meta name="robots" content="noindex">` until the Story is stamped
  `everInEdition` (sticky, set while it ranks into capped Brûlant or
  Top, spec #158), and the sitemap lists only stamped Story URLs. The
  page becomes indexable exactly when it ranks into a capped sort, the
  same moment the home first links it. A Story seen only in Tout is a
  thin page: kept, linkable, never advertised.
- **The sitemap is queried from the database** (`ever_in_edition`,
  ADR-0048) and rendered on demand, so it does not grow the deploy
  (ADR-0004).
- **Merge redirects stay out of the sitemap**: a sitemap lists
  destinations, not signposts.

## Considered Options

- **Delete never-in-Edition Stories, and index only the survivors**
  (issue #75, 2026-11-03): dropped. Deletion kept `data/` and the full
  site build bounded, a reason that went away with on-demand rendering
  (ADR-0004). It broke every external link shared from Tout.
- **Tombstones** (dead URLs redirect to the home): permanent machinery
  for a few URLs a day, and mass redirects to the home read as
  soft-404s. Moot once nothing is deleted.
- **Index every Story page**: it would advertise hundreds of thin pages
  the home never showed.

## Consequences

- The sitemap holds the permanent, indexed set: `/`, classement,
  méthode, mentions légales, and once-in-Edition Story pages.
- A below-cap live Story has no search presence while it sits in the
  pool. If it later ranks, it gains one retroactively.
- URLs already killed (by the cleanup, or the ~5,400 lost to the
  prototype's archive wipes) 404 on and deindex on their own. Nothing is
  retrofitted.
