# AI reads only RSS headlines and teasers; Outlet text is never published

Decided 2026-10-06; teaser cache added 2026-10-21.

Several Outlets (Le Figaro, franceinfo, Ouest-France…) formally reserve
text and data mining (`tdmrep.json`, EU DSM Directive art. 4), and most
block AI crawlers. French press neighbouring rights also cover the
display of article snippets.

## Decision

- **The AI reads only what each Outlet publishes in its own RSS feed:**
  the headline and the teaser. Never article pages, and never full bodies
  included in a feed.
- **The site and the repository never publish Outlet text.** Pages show
  headlines, links and Prisme's own Summaries and Differences. `data/`
  holds headlines and Prisme's output, never a teaser.
- **One extra feed field is kept: the image's Photo credit**, a name or
  an agency, stored beside the image URL. Captions and every other media
  text stay unread (ADR-0046).
- **Teasers live in a private cache.** The collector accumulates every
  teaser it sees into `.cache/teasers.json` (article id → teaser). It is
  gitignored and never committed, rendered or published. CI carries it
  between builds through the Actions cache. A new entry never overwrites
  an existing one. The Summaries pass reads old teasers from it, so
  whole-Story re-syntheses keep their input after Articles rotate out of
  the feeds (ADR-0006). A missing or corrupt cache degrades to
  headline-only input and never fails a build.
- **The same input for every Outlet.** If some Leanings were summarized
  from full articles and others from headlines, the Differences would be
  skewed.

## Considered Options

- **Scraping article pages for richer Summaries**: against the Outlets'
  TDM reservations, and unequal across paywalls.
- **Storing teasers in `data/`**: the repository is public. It would
  republish Outlet text.
- **Keeping teasers in memory only, never stored**: the first rule. A
  Story re-summarized days later had lost its first Articles' teasers,
  and fast-rotating feeds lost theirs within hours, skewing the camps.

## Consequences

- Summaries are short and depend on how much each teaser says, by design.
- Paywalled and free Articles are treated the same.
- Summaries can't be regenerated from scratch for Articles whose teasers
  were evicted from the cache. They fall back to the headline.
- Don't "improve" Summaries by scraping, or by publishing feed content,
  without revisiting this decision. AGENTS.md makes it a hard rule.
