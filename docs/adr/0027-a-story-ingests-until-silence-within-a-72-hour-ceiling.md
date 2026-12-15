# A Story ingests until silence, within a 72-hour ceiling

Decided 2026-10-21; ceiling added 2026-10-27. The window rule lives in
`pipeline/src/liveness.ts`.

A Story should hold one event whole, so a reader who comes back months
later finds it in one place with its real Coverage. A Story that never
closes, though, turns into a topic: before any window existed, one Story
reached 273 Articles across 27 Outlets. Three earlier rules each failed
in one of these two directions (see Considered Options).

## Decision

- **The founding instant** is the earliest `publishedAt` among a Story's
  Articles. It is derived on demand and never stored.
- **The Ingestion window** is
  `[founding, min(max(founding + 24h, newest + 12h), founding + 72h)]`,
  in instant arithmetic (`INGESTION_FLOOR_MS`, `INGESTION_SILENCE_MS`,
  `INGESTION_CEILING_MS`). There's no civil-date logic, so DST can't
  mis-time it.
  - **Floor:** every Story ingests for at least a full day. A Story
    founded in the French evening gets the overnight cycle of far time
    zones.
  - **Silence:** each new Article keeps the Story open 12 more hours. A
    longer silence closes it.
  - **Ceiling:** no Story ingests past 72 hours from its founding,
    however continuous the coverage. It binds only when the newest
    Article lands past `founding + 60h`.
- **Belonging:** an Article joins a Story only if its `publishedAt` falls
  inside that window. Nothing published before the founding ever joins.
  Such an Article stays Unassigned and is presented again next build.
- **Closing is permanent** (ADR-0005). Later coverage of the same event
  births an Episode (ADR-0018) that threads the Story's Topic (ADR-0024).
  The birth guard checks only live Stories (ADR-0030), so a closed Story
  never absorbs a birth.
- **The Story day** is the Europe/Paris day of the founding Article,
  fixed at creation. It keys the Story address (`/<storyDay>/<slug>/`)
  and the Episode age window. It never decides which Articles may join.
- **The collection window** (`COLLECTION_WINDOW_MS`, 24 h) is a
  different thing: it is what the feeds bring each build. It is
  decoupled from the Ingestion window.

## Considered Options

- **One Publication day per Story, open until 06:00 the next day**: an
  Article could only join a Story of its own Paris day, so a Story
  founded at 23:00 ingested for about an hour. Overnight coverage of US
  news forked into next-day duplicates. Dropped 2026-10-19.
- **A fixed 24 hours from the founding**: a saga covered for three days
  became one big Story plus near-duplicate fragments, each understating
  Coverage. Dropped 2026-10-21.
- **12 hours from the newest Article, with no floor**: measured to
  freeze 252 of 339 Stories earlier than the fixed 24 h, so more
  fragments, not fewer.
- **Silence alone, with no ceiling**: continuous coverage never closes a
  Story. The Trappes attack Story ran 95 hours and 383 Articles on the
  front page. Shrinking the silence instead re-fragments the median
  Story and still doesn't bound a continuous chain.
- **A 48-hour ceiling**: reshaped 10 Stories, including natural two-day
  sagas, to catch a tail of two. 72 h catches exactly those two.
- **A cap on Articles or Outlets per Story** (> 40 / > 15): it caps the
  file, not the chain, and real one-event Stories already exceeded it.
- **Reopening a Frozen Story when a later Article matches it**: kills
  fragments but brings back the unbounded mega-Story.

## Consequences

- Large Stories are the feature: one place per event. The Story page
  groups its Articles by Outlet, so it reads the same at 40 or 400
  Articles.
- Lifetimes, in a replay of 339 Stories (2026-10-21, day fragments
  merged through Topic links): median 17 h, p90 30 h, max 103 h. Over
  the 541 Stories on disk on 2026-10-27, 24 lived past 24 h, 10 past
  36 h and 2 past 60 h. The ceiling would have bound only those two. The
  next longest was 56 h. At deploy it froze one live Story (Trappes).
- Model inputs stay bounded. The grouping prompt shows each Story as its
  title, founding anchor and three latest headlines, whatever its size,
  and merging fragments shrinks the live pool. Whole-Story passes
  (ADR-0006, ADR-0023) see every headline, but the ceiling caps a Story
  at what 60 hours of continuous coverage brings (Trappes: ~350
  Articles), and the 25 % growth gate limits how often they fire.
- Every consumer of liveness (grouping, cleanup, Summaries, front page,
  Edition history) treats a ceiling freeze like a silence freeze. None
  assumes a Frozen Story ran to `newest + 12h`.
- `EPISODE_MAX_AGE_DAYS` (7) must stay well above the 72 h ceiling, so
  an Episode born after a ceiling freeze still finds its Topic.
- Silences longer than 12 hours (weekends, slow sagas) and events that
  outlive the ceiling continue as Episodes, threaded by their Topic.
- An Article published before every open window's founding is lost if no
  later Story admits it. Rare; the build log counts Unassigned Articles.
- Liveness has no stored state. Changing a constant re-evaluates every
  Story at the next build and can reopen recently Frozen ones, which
  ADR-0005 otherwise forbids. Weigh that before changing the formula.
