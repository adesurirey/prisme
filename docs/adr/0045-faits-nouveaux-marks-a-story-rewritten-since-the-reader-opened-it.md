# « Faits nouveaux » marks a Story rewritten since the reader opened it

Decided 2026-10-25 and 2026-12-03 (issues #102, #210). Pure core in
`packages/domain/src/trending.ts`, shared by the web and the app.

A reader who comes back wants to know which Stories they followed have
moved on. Prisme is a static site, built hourly and identical for every
reader, so that per-reader answer has to be computed on the device.

## Decision

- **The pipeline records the fact.** The Summaries pass stamps
  `summarizedAt` (the build instant) on a Story each time it actually
  rewrites its Summaries, the first time included (ADR-0006). A failed
  call or a missed budget stamps nothing.
- **A sighting is opening the Story page**, by any route: a card, the
  hero, a deep link, a shared link. List pages only read the baseline and
  never write to it.
- **The baseline records the version read, not the clock.** Each entry is
  `{ readSummarizedAt, readAt }`. A write never moves the version
  backwards (`max(stored, read)`), so reading a stale cached copy after a
  fresher one can't bring back a badge.
- **The badge fires** when the Story has a `summarizedAt` and the reader's
  entry has an earlier or null `readSummarizedAt`. A Story never opened
  never badges. Opening it again clears the badge. It is uncapped, and
  any length of absence counts.
- **Retention is 7 days on `readAt`.** It bounds storage and is never an
  eligibility rule.
- Badges are a pure function of the current Edition and the baseline. The
  web recomputes them on `pageshow`, so going back from the Story just
  read drops its badge. The app recomputes whenever the Edition or the
  baseline changes. Each client keeps its own storage (localStorage,
  AsyncStorage).
- **Label « Faits nouveaux », hint « Résumé mis à jour depuis votre
  lecture ».**
- **One colour outside the Leaning palette: sarcelle** (`--trending`,
  #0d9488 light, #2dd4bf dark). It means "this changed since you read it"
  and nothing else. Coverage bars, Leaning dots and Blindspot badges keep
  the three group colours. A second meaning would need a new ADR, not a
  reuse of the colour.

## Considered Options

- **Coverage gains since the last visit, capped to three**: the first
  rule. Uncapped, the first visit of a day badged nearly every Story (81 %
  at worst). Its floor of two Outlets silenced exactly the young Stories
  where most happens, and a scaled threshold is a better scarcity
  mechanism than a cap.
- **A « Nouveau » badge and a count pill for Stories absent from the last
  visit**: newness belongs in a list, not a marker. The chronological
  sort Tout does that job (ADR-0028).
- **Article growth of at least 25 % as a client-side guess**: only an
  approximation of "re-summarized". A rewrite without that growth went
  unmarked, and growth whose rewrite missed the budget badged falsely.
  Over 48 h of builds, 61 % of the day's Stories were re-summarized
  within any 24 h, yet the count rule showed 1 badge after a 4 h absence
  and 0 after 24 h, the inverse of what a returning reader should see.
  The recorded `summarizedAt` replaced it.
- **A per-reader « Nouveau » marker**: the research behind it is in
  `docs/research/new-stories-benchmark.md`.
- **A 4-hour baseline TTL**: a reader gone longer saw nothing. Comparing
  two recorded instants never goes stale.
- **Every card on a visited list counts as a sighting**: most badges
  landed on Stories the reader never opened, and it forced a 15-minute
  session window so clicking through wouldn't wipe the badges.
- **Recording the clock instead of the version**: the app renders its
  cached copy first. A clock stamp against a stale copy would mark a
  newer rewrite as already read, and that badge would be lost for good.
- **Flash green or outlined chips** for the colour: too loud. Violet and
  emerald were the runners-up.

## Consequences

- Badges are few: only Stories the reader actually opened that were
  rewritten since. The badge reads as a follow-up on reading, not as a
  density signal.
- A first-time reader sees no badge until they open a Story.
- The web Story page runs a client script to record the read.
- The baseline is client storage with no server copy. A version bump drops
  an unreadable blob and loses nothing the Archive holds (ADR-0047).
