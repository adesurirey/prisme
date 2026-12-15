# The Membership check matches facts, not topics

Decided 2026-10-14; refined 2026-10-19, 2026-10-25 and 2026-10-27
(issue #154). Questions in `pipeline/src/decision-model.ts`, grouping
prompt in `pipeline/src/gemini.ts`.

A Story holds a fact, never a theme (GLOSSARY). On 2026-10-14 one Story
held 92 Articles across 23 Outlets, mixing four distinct facts about a
lycéen mobilization: policing, the political stakes, street damage and a
planned march. Three to four Summary bullets per camp can't carry that,
and a Blindspot can never fire inside a theme every camp covered. Two
things let it happen. The Membership question accepted « le même sujet »
and judged from the Story title alone. The Grouping model saw each Story
as a title and a Section, so it couldn't tell a sub-fact from its parent.

## Decision

The line between "joins" and "starts its own Story" is the fact, on both
sides of grouping.

- **The question.** `MEMBERSHIP_QUESTION` asks whether the Article
  reports the same fact as the Story, or a direct development of it.
  - **Yes**: the same fact, or a development that wouldn't exist
    without it (follow-up investigation, new tolls, reactions about that
    fact only).
  - **No**: another fact, even on the same theme, movement, case or
    actors. **The own-headline-cycle test**: a development with its own
    fact, its own central actor and its own headline cycle, one that
    would make its own Story without the event that triggered it, is
    another fact (an Episode), even when it follows directly from it.

  The grouping prompt carries the same test, so the two prompts can't
  contradict each other.
- **What the check sees.** The Story's title, its **founding anchor** (the
  earliest member headline and its Paris day, labelled « Événement
  fondateur »), up to five member headlines picked by token overlap with
  the candidate (Jaccard, then recency, then order, with no model call),
  and the candidate's headline and teaser. Each view does a job the
  others can't. The anchor fixes what the Story is. The overlap-ranked
  digest answers whether the Story already reports this fact; recency
  alone would hide sub-facts older than the newest five headlines. For a
  proposed new Story, the seed is the anchor and the digest is the key's
  claimed members. The birth guard (ADR-0030)
  asks the same judgement of a whole proposed Story.
- **What the Grouping model sees.** Each open Story's title, Section,
  founding anchor and three latest member headlines. Fresh Articles are
  headline and Section only: the teaser stays with the check, where the
  decision is made. The prompt says the founder is what the Story *is*
  and the latest headlines are where it *is now*. A distinct-fact
  Article with a same-fact twin goes under a `newStoryKey`. One with no
  twin stays Unassigned and is presented again (ADR-0015).
- The founding anchor is derived on demand (`foundingAnchor`), never
  stored. The benchmark fixtures send exactly what production sends, so
  a real grouping failure can be replayed.

## Considered Options

- **Harden the prompt without changing inputs**: the checker can't
  distinguish sub-facts it isn't shown.
- **A splitter pass that re-clusters oversized Stories**: deferred, not
  rejected. It is the cure if prevention under-delivers, but it rewrites
  live Story files and needs its own exception to sticky membership
  (ADR-0005).
- **Present Stories by their latest headlines only**: on the 4-day
  Trappes Story, the digest and the latest headlines all showed the
  newest sub-thread. The founding headline scored 0 overlap and never
  appeared, so the judgement drifted with the Story. The anchor fixes
  the frame. Changing the criteria instead would have tuned them on one
  event.
- **Teasers in the grouping prompt**: redundant with the check, costly in
  tokens, and they made production inputs differ from the benchmark
  fixtures, so a failure couldn't be reproduced.
- **Reshaping the ranking to surface sub-facts**: granularity reaches
  the Edition through Stories. No sort (ADR-0028) tries to surface
  sub-facts inside a Story.

## Consequences

- The test leans toward splitting. A wrong split still reaches readers
  through its Episode link (ADR-0024). A wrong merge never splits again,
  because membership is sticky (ADR-0005).
- More Articles stay Unassigned until a same-fact twin arrives. They are
  retried and bounded by the collection window, and the build log counts
  them.
- The check payload grows by about six headline lines. That's negligible
  against the one-check-per-pair bound (ADR-0012).
- The Membership question has no offline benchmark. It is validated on
  real days. The grouping replay thresholds are in
  `docs/research/grouping-benchmark.md`.
