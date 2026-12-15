# « À la une » is one page with three sorts: Tout, Brûlant, Top

Decided 2026-10-21 to 2026-11-01 (issues #37, #128, #158). Keys in
`packages/domain/src/ranking.ts`, assembly in `pipeline/src/ranking.ts`
(`assembleEdition`), picker in `web/src/components/EditionHeader.astro`.

Prisme ranks Stories by the press's weight: how many Outlets report
them, never clicks. Readers come with three questions: what is hot now,
what weighs most today, and whether they missed anything. One ranking
can't answer all three. 80 % of visits are on phones, so the answers
have to fit one page header on a 360 px screen.

## Decision

### The pool: a rolling 24 hours, Frozen Stories included

- The pool is every Story with at least one Article published in the
  last 24 hours (`DAY_WINDOW_MS`), Frozen or Live. It is a rolling
  window, not a calendar day: at 07:00 the overnight coverage is still
  there. A Story leaves by decay, once no Outlet reports it inside the
  window, never at a clock edge.
- **Coverage is counted inside the window**: distinct Outlets with at
  least one Article in it, Opinion pieces included (ADR-0011). Front-page
  flags are display metadata and never rank (ADR-0008).

### Three sorts

| Sort | Page | Key | Size |
|---|---|---|---|
| **Brûlant** | `/` (home) | in-window Coverage × ½^(silence / 6 h) × ½^(age / 18 h) | top 25 |
| **Top** | `/top/` | in-window Coverage | top 25 |
| **Tout** | `/nouveau/` | founding instant, newest first | uncapped |

- **Brûlant.** Silence is the time since the Story's newest in-window
  Article (`FEED_HALF_LIFE_MS`). Age is the time since its founding
  instant (`FEED_FOUNDING_HALF_LIFE_MS`). That second clock never resets,
  so however loud the coverage, no Story holds the top for days.
  Coverage makes a Story last; silence and age sink it. Ties go to the
  newest in-window Article, then the newest founding, then id.
- **Top.** Pure in-window Coverage. Ties go to the newest in-window
  Article, then the earliest creation, then id.
- **Tout.** Every Story founded in the last 24 hours
  (`LATEST_WINDOW_MS`), newest founding first, then newest Article,
  then Coverage, then id. It is the one uncapped list, where reaching the
  end means having missed nothing. A Story founded inside 24 hours has
  all its Articles inside 24 hours, so Tout is a subset of the pool by
  construction.
- **The cap of 25 (`RANKED_CAP`) is an editorial choice: it keeps the
  page scannable.** It isn't there to save money. Summaries are the
  only thing the AI budget rations (ADR-0006).
- **`everInEdition` stamps only Brûlant and Top members**, the Stories a
  capped page links. The cleanup (ADR-0005) and Story-page indexing
  (ADR-0042) read that flag.
- Every ranking is deterministic across builds.

### One page, one select

- « À la une » is the h1 on every sort page. The sort is a setting of
  that page, never a page name. Back links always say « À la une ».
- The picker is a real button opening the native picker of a visually
  hidden `<select>` (`showPicker()`). That gives the platform's own
  wheel or sheet, with no ARIA to get wrong. Changing the select
  navigates. `<noscript>` links stand in without JS. The order is
  Tout, Brûlant, Top: pure chronology, then chronology weighted by
  Coverage, then pure Coverage. The app's control doesn't follow it yet
  (#280).
- **Only Brûlant, the home, is indexed.** `/nouveau/` and `/top/` ship
  `noindex`, stay out of the sitemap and stay crawlable. robots.txt is
  untouched, because a disallow would hide the page from the crawler
  that must read the noindex.
- Each sort is a complete static page under its own URL. There are no
  query strings and no client-side re-sort. The load-more batch equals
  the cap, so the capped sorts render whole and only Tout paginates.
- Each sort page shows a temporal anchor on every screen size: Brûlant
  « 24 dernières heures », Top its build date, Tout its founding
  window. Tout's empty state names the window and the last collection
  time, because an hourly static site must be honest about its
  freshness.
- Cards show the Story's age, counted from the founding instant
  (« 5 min », « 1h », « 2j »).

## Considered Options

- **A fixed top 20**: the cap existed only because the free tier couldn't
  pay for more Summaries, so an AI budget hid Stories from readers.
  Dropped 2026-10-17.
- **Uncapped ranked pages**: a median of 56 Stories, a list a first-time
  mobile visitor never gets through. A cap of 30 was measured. 25 was
  the owner's call.
- **Front-page presence as the first ranking tier**: it measured feed
  rotation, not editorial weight. Ouest-France and Le Figaro took 19 of
  20 slots, and the day's widest Story fell below the cut.
- **Counting `everFrontPage` alongside the snapshot**: it softens the
  feed-rotation erasure, but keeps front-page presence (a property of
  5 of 21 Outlets) as a ranking input. That reintroduces the same
  concentration at a lower magnitude.
- **Calendar-day editions**: a thin morning edition that drops overnight
  international coverage at midnight.
- **A backfill of previous days' Stories below today's**: with 21–43
  Stories a day, the live pool alone covers the start of a day, and an
  uncapped backfill would grow the Edition forever with old Frozen
  Stories.
- **Brûlant with only the silence clock** (the « Le fil » key): the clock
  reset with every Article, so a loud Story held the top for up to 85 h.
  The founding clock's bracket was 12–24 h. 12 h cut still-covered Stories
  too hard; 24 h left a longer tail. 18 h brought the maximum top-3
  residence down to 44 h.
- **A shorter chronological window** (« En direct », 8 h then 12 h): too
  short to carry what the cap cuts. 24 h matches the pool exactly.
- **« 7 jours »**, a weekly edition floored at 10 Outlets: nobody read it,
  and it diluted the picker. Removed 2026-10-30. A weekly habit, if it
  ever forms, returns as a new experiment.
- **Names.** « Nouveau » read as "new since my last visit" and clashed
  with the « Faits nouveaux » badge, so it became « Tout » (the URL and
  keys stayed). « Tendance » was rejected for Brûlant because it promises
  growth while the sort delivers decaying heat. It remains the fallback
  name.
- **Inline pills instead of a select**: an overflowing pill row hides its
  own affordance on a 360 px screen.
- **Indexing every sort**: near-duplicate lists over the same Story URLs
  would compete for the canonical, and the freshest page wouldn't be
  sure to win.

## Consequences

- The measurements behind the half-lives, the cap and the windows are
  in `docs/research/sorts-benchmark.md`. Re-run `pnpm backtest:feed`
  (free) before changing any of them, or the default sort.
- Brûlant as the default is still an open owner decision. The capped
  Brûlant and Top lists share about 18 of 25 Stories, so switching is one
  preselected option.
- The ranked pages drop their tail. It stays reachable on Tout, and every
  Story keeps its own page.
- The select replaced the last crawlable link between sorts. That's
  fine only while the other sorts stay unindexed. Re-indexing one means
  putting it back in the sitemap and giving it real links (footer or
  desktop) at the same time. The `noindex` itself is one meta tag per
  page, so it's easy to reverse.
- The Edition artifact keeps its original field names: `latestStories`
  (Tout), `feedStories` (Brûlant) and `stories` (Top). The web and the
  app read them as the `new`, `hot` and `top` sorts.
- A new sort costs one picker entry, one page, one sitemap filter and one
  `noindex`, never a header redesign.
