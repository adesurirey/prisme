# Story files are published, one per Story page

Decided 2026-12-01 (issue #208). Amends ADR-0043: its "never published"
list no longer holds `data/stories/*.json`. Amended by ADR-0046: the
Story's Share card, `/<storyDay>/<slug>.png`, ships from the same path
set, and the build test allows it beside the JSON.

## Context

ADR-0043 kept the Story files off the site because the Edition's
embedded lists "superseded" them. That holds only while the app never
leaves the home lists. The web publishes a page for every Story file —
Live Stories in the Edition, Live Stories below the cut, every Frozen
Story that ever entered the Edition (ADR-0005) — about 1,800 pages,
while the app could open only the ~70 Stories embedded in
`edition.json`. A Story that sinks out of the Edition between a render
and a tap, a path restored after a kill, and every future way into an
older Story (deep links, Episode links, the Archive) all landed on a
dead end.

## Decision

- **Each Story page gets a sibling JSON file**,
  `/<storyDay>/<slug>.json`: the Story file as-is, no second shape, no
  trimming — the app types it with `@prisme/domain` like the Edition.
- **It is built by `astro build` itself**, from the same path set as the
  HTML page (`storyStaticPaths`). The page and the JSON appear and
  disappear together: the never-in-Edition deletion rule (issue #75) and
  merges prune both. There is no second publication rule and the copy
  allowlist of ADR-0043 is unchanged.
- **Still never published**: `classifications.json`, `topics.json`,
  `redirects.json` and the raw `stories/` directory. The published JSON
  holds nothing the HTML does not render (ADR-0003); a build test fails
  if anything but Story files ships under the day paths.
- **The app resolves a path against the Edition first**, then fetches
  the Story's JSON on demand, disk-caches it (ETag revalidation,
  bounded by entry count) and treats a `404` as "no longer published".
- **No `activity` backfill**: a Story frozen before issue #186 carries no
  bins and its page shows no chronology either; the JSON publishes what
  the page renders.
- **Merge tombstones are out of scope**: an absorbed Story's path is not
  published, so the app shows the not-found state with the web link —
  the site's HTML redirect still works there. Following redirects in the
  app is a later decision.

## Consequences

- The Pages artifact gains ~1,800 small files (median ≈8 KB raw, max
  ≈300 KB, gzipped by Pages) next to the HTML pages; the app fetches only
  one on demand.
- Freshness is the Edition's: the hourly run plus the Pages edge cache.
- Deep links, when they land, must keep the `.json` siblings out of the
  `apple-app-site-association` paths and the Android intent-filter
  patterns, so only the HTML URLs open the app.
- The Edition client stays the app's single data seam: `useEdition`
  reaches Stories as well as the Edition.
