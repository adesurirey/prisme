# The Front page is declared by the Outlet, never inferred

Decided 2026-10-07. Collection in `pipeline/src/collect.ts`.

For Outlets without a `une` feed, Prisme used to mark the 10 most recent
Articles of their `latest` feed as Front page. For 16 of 21 Outlets,
"Front page" therefore meant "the 10 freshest items of a chronological
feed", and readers saw « À la une chez… » on Articles the Outlet never
put forward.

## Decision

- **`frontPage` is true only when the Outlet itself declares it** through
  its `une` feed. `everFrontPage` records that a Story ever had one.
- **`latest` feeds contribute their Articles unflagged**, capped at the 20
  most recent (`MAX_LATEST_ARTICLES`). That cap bounds classification and
  grouping cost and makes no Front-page claim. `une` feeds are uncapped.
- **Front page is display metadata only.** It shows as « À la une chez… »
  on Story pages and as a flag in the Summaries input (ADR-0006). It
  never ranks: Coverage does (ADR-0028).

## Considered Options

- **Keep the 10-most-recent guess**: it claimed editorial knowledge the
  Outlet never gave.
- **Guess only for undated feeds** (Le Parisien): date order is no more a
  Front-page declaration than feed order.
- **Reclassify feeds that are literally the Outlet's une page**
  (`lexpress/rss/alaune.xml`, `tf1info/rss-une.xml`) as `une` feeds:
  plausible, but each one needs per-Outlet evidence, like everything in
  `outlets.ts`. Bring that evidence Outlet by Outlet.
- **Take every in-window Article with no cap**: the biggest feeds carry
  100–200 items, and the Decision model and grouping bill per Article.

## Consequences

- « À la une chez… » shows only Outlets with a declared `une` feed. A
  thin list is the honest state, not a bug to fix by guessing.
