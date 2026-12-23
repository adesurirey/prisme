# Summaries re-synthesize the whole Live Story, within a per-build budget

Decided 2026-10-07 to 2026-10-21 (issue #7). Prompt and pass in
`pipeline/src/summarize.ts`.

Every Story page carries per-Leaning Summaries and Differences. They are
written into the Story file, because Prisme never stores teaser text in
the repository (ADR-0003) and a published page must not change after the
fact. The model runs on a free tier with a daily quota, so calls are
rationed.

## Decision

- **One call per Live Story that grew.** A Story gets a Summaries call
  when it has never been summarized, or when its Article count grew at
  least 25 % since its last pass (`grewAtLeast`, the growth gate shared
  with retitles, ADR-0023). Unchanged Stories make no call. Frozen
  Stories are never rewritten (ADR-0005).
- **Whole-Story re-synthesis.** The input is the Story's whole Article
  set: headlines, plus each teaser while it is in the feeds or in the
  private teaser cache (ADR-0003), each with Outlet name, granular
  Leaning (ADR-0010), Opinion-piece and Front-page flags, plus the title
  and Section. The previous Summaries are never fed back. Each call is a
  fresh synthesis at `temperature: 0`.
- **The budget**: at most `SUMMARIES_BUDGET` = 20 calls per build, given
  to the eligible Stories of Top in rank order, then to those of Brûlant
  (ADR-0028). These are the Stories that get indexed (ADR-0042), so an
  indexed page has Summaries unless its calls failed or the budget ran out.
  A Story in both lists is handled once. The budget comes from the
  measured free-tier quota (2026-10-17). RPD 500 is the binding limit. Grouping and the Title pass take about 48 calls a day,
  which leaves about 450, or about 19 per hourly build, rounded to 20.
  RPM 15 doesn't bind: calls are sequential, and the 45 s 429 backoff
  absorbs the occasional collision (peak observed 17/15). TPM 250K
  doesn't bind either (peak observed ~120K). A Story outside the budget keeps its Summaries as they
  are until a later build reaches it. **The budget rations Summaries,
  never visibility**: no Story is hidden because it has no Summary.
- **What is written**: `summaries` (bullets per Coverage group, only for
  groups that cover the Story), `differences` (exactly one treatment
  bullet per covered group, in the order gauche, centre, droite),
  `promptVersion` (bumped by hand on any prompt or schema change),
  `summarizedArticleCount` (the growth gate's watermark) and
  `summarizedAt` (the instant of the rewrite, which the reader badge
  reads, ADR-0045).
- **Prompt rules**:
  - Summaries speak for the group as a whole and name an Outlet only when
    accuracy needs it.
  - Differences describe each camp's media: angle, vocabulary, what they
    put forward and what they leave out. They never adjudicate the
    political debate. What a camp's media merely relay from other camps
    isn't that camp's treatment. Nuance within a group (centre droit vs
    droite) goes inside that group's own bullet.
  - A Story covered by one group gets a Differences bullet on that
    group's framing, and says there is nothing to compare only when
    that's true.
  - Never reproduce an Outlet's formulation, but keep the sources'
    precise facts: proper names, exact categories, figures, places.
    Quote striking formulas in guillemets rather than paraphrasing them
    into abstractions.
- « Non couvert par … » is derived from Coverage in the UI, never stored.
- **Retries**: a 503 follows Grouping's schedule (5 s, 30 s, 2 min) and a
  429 waits 45 s. Calls are sequential, so all retry waits of a build share
  one budget, `SUMMARIES_WAIT_BUDGET_MS`, equal to one full 503 schedule
  (about 2.6 min). Once a wait no longer fits, the call fails.
- A failed call degrades: the Story keeps its previous Summaries and is
  retried at a later build. It never fails the build.

## Considered Options

- **Generate Summaries at render time or on demand**: impossible without
  stored teasers, and it would change a published page after the fact.
- **Update the previous Summaries with the new Articles only** (prompts
  sum-1 to sum-3): the model patched its own output and produced a
  chronicle that misled a reader arriving mid-Story.
- **Feed the previous Summaries back as context**: anchors the model on
  stale wording and brings the patching back.
- **Summarize only a recent window of Articles**: summarizes the Story's
  last day, not the Story.
- **Re-summarize on every new Article**: a 100-Article Story was
  re-summarized hourly for +1 Article. The 25 % gate cut calls by 22 %.
- **A higher budget**: typical days used only ~162 of the 500 daily
  requests (measured with Top alone), but busy days would trip RPD 500, and the per-build retries
  would then waste quota on failures. Raising it means re-measuring the
  quota first.
- **Drop teasers for every Article, so all inputs look alike**: recent
  Articles carry teasers and old ones may not, so the input is uneven by
  design. Dropping teasers everywhere would trade framing detail for
  uniformity. The full Article set anchors each synthesis, which bounds
  the weight of the richer recent slice. Fairness between camps (ADR-0003)
  is about every Outlet getting the same kind of input, not every
  Article.
- **Summarize Top only**: Brûlant Stories that never reached Top were
  indexed without Summaries. In December 2026, about 30 % of indexed pages
  had none (issue #284).
- **Index only Stories that have Summaries**: a failed call or a spent
  budget would then decide what search engines see.
- **A full 503 schedule for every Story**: a sustained outage could hold
  the build for close to an hour.
- **Hide Stories that can't be summarized** (the original cap of 20
  Stories): let an AI budget decide what readers see.
- **Grouped contrast bullets for Differences** (sum-5), or extra
  divergence bullets: prose that restated the Summaries and didn't
  guarantee every camp appeared.
- **Placeholder Summaries for uncovered groups**: invites invention, for
  text the UI derives on its own.
- **Gemini Flash instead of Flash-Lite**: about twice the cost against
  the free tier. See `docs/research/summaries-model-comparison.md`.

## Consequences

- A Live Story's wording changes whenever it is re-summarized, rather
  than growing. `temperature: 0` ties the change to the corpus, not to
  sampling noise.
- Staleness of up to 25 % of a Story's Articles is accepted.
- A Story that freezes before its last pass succeeds keeps the Summaries
  it had, permanently.
- Teasers are richer for recent Articles. When an old teaser is evicted
  from the cache, that Article falls back to headline-only input, which
  is less information but never wrong.
- Summaries are model output, not stored feed text. The prompt asks for
  paraphrase. No automated guard against parroting is possible, because
  teasers are never in the repository to compare against.
- Raising the budget means re-measuring the quota, not reworking code.
