# Story data is published, one per Story page

Decided 2026-12-01 (issue #208); moved to the versioned API 2026-12-17
(issue #258). Rolling out through #266: until it ships, the data is a
`/<storyDay>/<slug>.json` file beside each page.

## Context

At first the app read only the Stories embedded in the Edition. That
works only while the app never leaves the home lists. The web publishes
a page for every Story (ADR-0005), thousands of pages, while the app
could open only the ~70 Stories the Edition embeds. A Story that sinks
out of the Edition between a render and a tap, a path restored after a
kill, and every future way into an older Story (deep links, Episode
links, search, Topic pages) all landed on a dead end.

## Decision

- **Each Story page has its data at `/api/v1/stories/<storyDay>/<slug>`**
  (ADR-0049): the Story as-is, no second shape, no trimming. The app
  types it with `@prisme/domain` like the Edition.
- **One publication rule.** The page, the data and the Share card
  (`/<storyDay>/<slug>.png`, ADR-0046) exist for the same Stories, from
  the same Story address (`storyAddress`): a Story's three appear
  together and only a merge removes them. A hot-set Story's data ships as
  a static file with its page; any other Story's is read from Postgres
  on demand (ADR-0004).
- **The published data holds nothing the HTML does not render**
  (ADR-0003). A test fails if anything but Stories is served under the
  Story routes.
- **The app resolves a path against the Edition first**, then fetches
  the Story's data on demand, disk-caches it (ETag revalidation,
  bounded by entry count) and treats a `404` as "not published".
- **No `activity` backfill**: a Story frozen before issue #186 carries no
  bins and its page shows no chronology either. The data publishes what
  the page renders.
- **The app does not follow merge redirects yet.** An absorbed Story's
  data route answers `404`, so the app shows the not-found state with
  the web link, where the `301` works. Following redirects in the app
  is a later decision.

## Considered Options

- **A JSON file beside each page, `/<storyDay>/<slug>.json`, built by
  `astro build`** (issue #208): dropped with the static site as the
  app's API (ADR-0049). Every Story's file was rebuilt and re-uploaded
  every hour.
- **Only the Stories embedded in the Edition**: the dead ends above.

## Consequences

- Deep links, when they land, must keep the `/api/` paths out of the
  `apple-app-site-association` paths and the Android intent-filter
  patterns, so only the HTML URLs open the app.
- The Edition client stays the app's single data seam: `useEdition`
  reaches Stories as well as the Edition.
