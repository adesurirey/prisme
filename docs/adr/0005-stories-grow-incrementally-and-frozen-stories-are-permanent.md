# Stories grow incrementally, and Frozen Stories are permanent

Decided 2026-10-07; failure policy reversed 2026-10-08 (issue #40).
Grouping in `pipeline/src/grouping.ts`, the model client in
`pipeline/src/gemini.ts`.

The Edition rebuilds every hour, and a Story page's URL must live
forever. Regrouping everything each build would reshuffle ids and slugs.
A Story that changes after it closes would break what a published page
promised.

## Decision

- **Each build starts from the existing Stories** and assigns only
  Articles that aren't in a Story yet. **Membership is sticky**: once an
  Article is in a Story, it stays there.
- **The Grouping model** (Gemini Flash-Lite, Google's free tier) makes
  one structured-output call per build and proposes assignments and
  births. It never writes titles (ADR-0023). Retries:
  - a 429 waits about 45 s once (per-minute quotas reset on that
    timescale);
  - a 503 (Google-side capacity) walks 5 s, 30 s, then 120 s;
  - any other retryable failure retries once.

  A spent schedule fails the build.
- **Every merge into an existing Story gets a Membership check** (Jev,
  through OpenRouter), a yes/no question about the fact (ADR-0018). The
  model's own confidence never bypasses it, because a generic title
  makes it easy to be confidently wrong. Proposed births are checked
  against live Stories too (the birth guard, ADR-0030), so no path
  creates a Story without a check. There is no per-build cap on checks
  (ADR-0012).
- **Failures fail loudly, never degrade into permanent damage.**
  - A failed Grouping call or Title pass fails the build. Nothing is
    written, the last committed Edition stays live, and CI goes red.
  - Membership checks and Classification fail the build only when every
    check fails, meaning the model is down. An isolated failure leaves
    its Article Unassigned or unclassified, and it is retried next
    build.
  - Summaries degrade instead: a later build catches up (ADR-0006).
- **A Story's id and slug are fixed at creation.** The slug derives from
  the first title. An existing Story keeps its slug. Within a build, the
  smallest Story id keeps the bare slug and the other collisions get an
  id suffix, resolved from ids, never from ordering.
- **A Frozen Story** (its Ingestion window closed, ADR-0027) is never
  modified and never reopened. A later Article about the same event
  starts a new Story, an Episode.
- **Every Story is kept for life**, its page and its record, whether or
  not it entered the Edition. Only indexation follows the Edition: a
  Story never ranked into Brûlant or Top stays noindex (ADR-0042).
- **The one manual exception** is `pnpm merge-stories`, for a split a
  human judges wrong. The absorbed Story's URL always gets a redirect to
  the surviving Story.

## Considered Options

- **Regroup everything from scratch each build**: reshuffles ids and
  slugs, which must be permanent.
- **Reopen a Frozen Story when a fresh Article matches it**: editing a
  "permanent" record defeats permanence. A new Story across a gap keeps
  the rule simple.
- **Degrade to one-Article Stories when a model call fails**: the first
  policy. On 2026-10-08, one 429 wrote 456 permanent singletons, and a
  full rebuild was the only fix. Reversed to fail-the-build (issue #40).
- **An assignments cache next to the Stories**: redundant. The Stories
  are the record.
- **Delete Frozen Stories that never entered the Edition** (issue #75,
  2026-10-10): dropped. It kept `data/` and the full site build bounded,
  a reason gone once older pages render on demand (ADR-0004). It broke
  every link shared from Tout.
- **Route Gemini through OpenRouter, like the Decision model**: paid per
  token, while the free tier (about 1,000 requests a day) dwarfs what
  hourly builds need.

## Consequences

- A wrong merge or a wrong split is permanent. The fact-matching check
  (ADR-0018) and the fail-loud rule bound the damage. The grouping replay
  (`pnpm benchmark:grouping`, `docs/research/grouping-benchmark.md`) is
  the offline guard against regressions.
- A failed Grouping call loses the Articles of that build's feed tail
  (about an hour). That's cheap next to permanent singletons, and CI red
  is the visible signal.
- Google's free tier may train on prompts, so only public RSS headlines
  and teasers are ever sent (ADR-0003).
