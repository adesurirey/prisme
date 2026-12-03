# « Faits nouveaux » marks Stories the reader opened, not Stories they scrolled past

Decided 2026-12-03 (grilling on issue #210). Amends ADR-0029 (what
counts as a sighting, the merge, the session window) and ADR-0031 (what
the baseline records). Applies to the web and the mobile app alike.

## Context

Since ADR-0029 a sighting is being *on a page that lists the Story*:
every card of a visited sort page — hidden load-more tail included —
records the reader's seen-at, and the badge fires when the Story's
`summarizedAt` (ADR-0031) is later. In use, most badges land on Stories
the reader never opened. The badge says "the résumé changed since you
read it"; for a Story whose résumé was never read, that is noise — it
changed, but nothing the reader knew changed with it.

The list-visit definition also forced a 15-min session window: a visit
overwrote the baseline, so clicking a Story and coming back would have
wiped the badges just shown.

A mobile port (issue #210) adds a second problem: the app renders its
disk-cached Edition and Story first, then the fresh copy. Recording the
clock (`now`) against a stale copy marks a newer rewrite as already seen
— that badge is lost for good.

## Decision

- **A sighting is opening the Story page**: any arrival — a card, the
  hero, a deep link, a shared link, another Story's link. No scroll-depth
  or dwell threshold. List pages only read the baseline; they never
  write it.
- **The baseline records the version read, not the clock**: an entry is
  `{ readSummarizedAt, readAt }` — the `summarizedAt` of the Story as
  rendered (null when it had none) and when it was read. A write never
  moves the version backwards (`max(stored, read)`), so reading a stale
  cached copy after a fresher one cannot resurrect a badge.
- **The badge fires** when the Story has a `summarizedAt` and the reader
  has an entry whose `readSummarizedAt` is null or earlier. Never read →
  never badges. Uncapped. Opening the Story again clears it.
- **Retention stays 7 days**, measured on `readAt` — a storage bound,
  never an eligibility rule (ADR-0031).
- **The session window is gone** (web `RECOMPUTE_WINDOW_MS` and its
  sessionStorage): with lists no longer writing, there is nothing to
  protect. Badges are a pure function of the current Edition and the
  baseline; the web list recomputes on `pageshow` so a back navigation
  from the Story just read drops its badge; the app recomputes whenever
  the Edition or the baseline changes.
- **The pure core lives in `@prisme/domain`** — eligibility, the
  write rule, retention, the blob type — shared by both clients; each
  keeps its own storage wiring (localStorage / AsyncStorage).
- **The badge's explanation changes** from « Couverture et résumé
  enrichis depuis votre dernière visite » to wording along the lines of
  « Résumé mis à jour depuis votre lecture » (final copy checked against
  `docs/brand.md`); the label « Faits nouveaux » stays.

## Consequences

- Far fewer badges: ADR-0031's ~28-of-46 for a daily reader becomes
  "the Stories you actually read that were rewritten since". The badge
  reads as a follow-up on reading, not a density signal.
- The web baseline's storage version bumps; existing blobs (list-visit
  seen-ats) are dropped unread (POC rule): no web reader sees a badge
  until they have opened a Story under the new rule.
- The Story page now runs client script on the web to record the read.
- GLOSSARY's Trending Story entry is updated by this ADR.
