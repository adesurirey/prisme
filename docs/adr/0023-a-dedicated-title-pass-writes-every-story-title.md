# A dedicated Title pass writes every Story title

Decided 2026-10-17; founding anchor added 2026-10-27. Prompt and rules in
`pipeline/src/title-pass.ts`, the only place a Story title is written.

A title is the home page's main entry and, through the slug, a Story's
permanent URL. While titles were a side output of the Grouping call, the
title rules were the densest instructions in its prompt, and they
drifted both ways. Some titles escalated a qualification the sources
didn't use (« attentat »). Others dropped the facts every headline
shared: an Oregon school shooting by a former pupil became « Un
adolescent auteur d'une fusillade dans une école aux États-Unis ».

## Decision

- **One Title pass per build**, a structured-output call after Grouping
  and Topic resolution, before any file is written. The Grouping model
  only groups.
- **Births**: every Story born this build (two or more Articles,
  ADR-0015) gets its title here. Its headlines are sent, plus the
  previous Episode of its confirmed Topic with the Topic's label
  (ADR-0024), so the title can say what changed since the episode the
  reader saw.
- **Updates**: a Live Story that grew at least 25 % since its last title
  pass (`grewAtLeast`, shared with Summaries, ADR-0006;
  `titledArticleCount` is the watermark) is sent with its current
  title, its **founding anchor** (the earliest member headline and its
  Paris day) and its whole headline history. It is retitled only when
  the current title is contradicted by the group or foreign to it. The
  title names the founding event; a later development can at most
  complete it after a colon.
- **The title rules**:
  - **Fidelity, both ways.** No qualifying word that no source headline
    uses, and no weakening of a qualification the sources share.
  - **Content from the group.** Facts the headlines establish (names,
    places, figures, consequences) appear in the title, proper nouns
    included, because the seed guard matches title tokens. The outlets'
    structure never does (« citation » : …, hooks, prefixes like « À la
    une »).
  - **Style.** A named actor, an action verb, a concrete complement.
    Never an agentless noun phrase (« Condamnation de… »). No
    rhetorical or judgment words: neutrality is about stance, not
    vagueness.
  - **No length limit.**
- **Slugs are fixed at birth** from the first title and never re-derived
  (ADR-0005). A retitle changes `story.title` only. A Frozen Story's
  title is as immutable as its slug.
- **An incomplete answer is asked again once**, for the untitled births
  only: valid JSON can still skip a Story.
- **A failed pass fails the build**: an HTTP error or an unparseable
  answer once Grouping's retry schedule is spent (a 503 waits out the
  demand spike), or a birth still untitled after the second ask. Nothing
  is written, the same posture as Grouping (ADR-0005). Inputs are
  headlines only (ADR-0003).

## Considered Options

- **Titles from the Grouping call**: rules buried in the prompt that
  assigns hundreds of Articles. Drift appeared in both directions, and
  a grouping regression couldn't be told apart from a title regression.
- **Titles from the Summaries call**: its budget (ADR-0006) would leave
  Stories untitled, and its failures degrade silently. That's wrong for
  the home page's main entry.
- **A length cap (40–110 characters)**: the model read it as permission
  to drop shared facts. Without a stated limit, it infers there is none.
  Slugs truncate at 64 characters and the UI has no clamp.
- **Retitling from the latest headlines alone**: a 4-day Story was
  retitled three times, each title naming the newest development (the
  Trappes ratchet). The founding anchor fixed the frame.
- **Retitling on every gained Article**: a 100-Article Story was retitled
  hourly for one more Article. The 25 % gate replaced it.

## Consequences

- Titles are prompt-governed, with no style linter. A regression shows in
  `data:` commits, not in tests. A title sample in the grouping benchmark
  is the next step if drift recurs.
- One more call per build (two when an answer is incomplete) against the
  shared free-tier quota, which the Summaries budget accounts for
  (ADR-0006).
- A from-empty build makes the pass's input as large as the Grouping
  call, so its output cap and retry posture match.
- After a Story freezes, the only way to correct its title is a manual
  edit of its record.
