# Architecture Decision Records

Each ADR records a decision that is true today: what was decided and why,
plus the alternatives that were rejected. The code and `GLOSSARY.md` say
*what* the system does; an ADR says *why*. Read every ADR as current. If
one disagrees with the code, one of them is a bug. Fix it in the same PR.

**These rules are authoritative in this repository.** They override any
generic ADR guidance an installed skill brings (for example
`domain-modeling`'s `ADR-FORMAT.md`), on numbering and amendments in
particular. Where the two disagree, follow this file.

## Rules

1. **Refinement: edit in place.** When the decision stands but a value, a
   detail or a section changes (a window goes from 12 h to 24 h, a new
   layer ships), rewrite the text. Don't add "Amended by" banners or
   dated amendment sections. Git keeps the history.
2. **Reversal: write a new ADR and delete the old one.** When a different
   decision replaces the old one, the new ADR lists the dropped approach
   under Considered Options ("we did X, dropped it because Y"). Delete
   the old file and repoint every citation in the same PR.
3. **One area, one ADR.** If a new decision would amend an existing ADR,
   fold it into that ADR instead of writing a second one.
4. **Numbers are permanent.** They are never reused and never renumbered,
   so gaps are normal. When ADRs are merged, the result keeps the number
   most cited in the code. A new decision takes the next free number
   (one above the highest ever used, deleted ones included).
5. **Only the decision, the why and the rejected options.** Trial
   protocols, rollout notes, watch lists and measurement dumps expire
   once the change ships. Put them in `docs/research/` and link them.
6. **The bar.** Write an ADR only when the decision is hard to reverse,
   surprising without context, and the result of a real trade-off.
   Anything else belongs in `GLOSSARY.md`, `docs/brand.md` or a code
   comment.

Every `ADR-NNNN` cited anywhere in the repository must name a file in
this directory. `packages/domain/src/adr-references.test.ts` enforces it.

## Template

```md
# {The decision, as a sentence}

Decided {YYYY-MM-DD} ({issue}).

{Context: the problem, in a paragraph or two.}

## Decision

{What we do.}

## Considered Options

- {Option}: {why not}.

## Consequences

- {Non-obvious effects.}
```

Only the title and the decision are required. Add the other sections
when they say something.
