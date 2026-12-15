# The Archive is durable, and data shapes change by forward migration

Decided 2026-12-15 (issue #257, spec #256). Replaces the « POC rule »
(no backward compatibility, wipe and rebuild) that ADRs 0016, 0024,
0029, 0039, 0042 and 0043 cite; those ADRs stay as history.

## Context

Until now `data/` was disposable. AGENTS.md forbade migrations,
versioning and tolerant readers, and `pnpm edition:wipe` deleted
`data/stories/` and rebuilt from scratch whenever a pipeline algorithm
or a domain type changed (ADR-0002, ADR-0015, ADR-0024). That was the
right trade for a prototype: no compat code, and a rebuild cost a few
euros of model calls.

Prisme has left the prototype phase. The Archive holds thousands of
Stories, every one with a URL that must live forever (ADR-0005,
ADR-0042); its Topics, Episodes and Summaries cost real money to
produce and cannot be re-derived faithfully (a rebuild re-rolls Story
ids and groupings, ADR-0024). Past wipes already killed ~5,400 URLs
(ADR-0042). The app is going to the stores, where old versions stay
installed after a deploy (spec #256). Agents follow AGENTS.md
literally, so a rule that invites wipes will get them.

## Decision

The Archive is durable. Four rules, in AGENTS.md:

- **A data-shape change ships as a forward migration.** While the data
  is files (`data/`): a reviewed one-off transform script, dry-run
  first, run on the real archive once a human has read it. Once the
  data is in the database: a schema migration.
- **Never wipe.** A changed algorithm applies from the next build on;
  past data keeps what it was written with unless a migration says
  otherwise. `pnpm edition:wipe` and its script are removed.
- **A tolerant reader is allowed only while its migration is in
  progress**, and is deleted in the PR that completes it. This is the
  old rule's good half kept: no permanent compat code, no « handle
  legacy field » that outlives its migration.
- **API changes are additive within a version.** A removal or a change
  of meaning needs a new version; installed app versions keep working
  against the old one.

`data/classifications.json` is part of the Archive: Article ids are
content-based, so the cache stays valid across algorithm changes, and an
id-scheme change is a data-shape change like any other (re-key it in the
migration).

## Considered Options

- **Keep the POC rule and rely on git history as the backup**: rejected.
  History can restore files, but a wipe re-rolls ids, groupings and
  Topics: the restored data would not match the rebuilt one, and every
  wipe breaks published URLs.
- **Permanent tolerant readers instead of migrations**: rejected. Each
  past shape would stay readable forever, so the code carries every
  shape the data ever had and nobody knows which branches are dead.
  A migration pays once and leaves one shape.
- **Versioned data files** (`schemaVersion` on every file): rejected for
  files: it is the permanent-reader option in disguise. A schema
  migration table does the same job in the database.

## Consequences

- A PR that changes a data shape carries its migration; reviewers check
  it, not just the type change.
- A paid, slow wipe is no longer the shortcut for an algorithm change:
  new behavior applies forward, and a rework of past data goes through a
  reviewed migration.
- Normative « POC » comments in the code (`trending.ts`,
  `refusal-cache.ts`, the app's Edition client) are reworded. Client
  storage with no server copy (the read baseline's version bump) is
  disposable by nature, not by the old rule: dropping an unreadable
  blob there loses nothing the Archive holds.
- ADR-0017's `edition:wipe` consequence and the other past ADRs that
  cite the POC rule describe how things were; they are not rewritten.
