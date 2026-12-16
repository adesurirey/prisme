# Postgres is the system of record, and Editions publish hourly from it

Decided 2026-12-17 (issue #258, spec #256). Rolling out through #256:
until #267 ships, the pipeline still commits `data/` to the repository.

Prisme started with no server and no database. The git repository was
the database: every hourly build committed `data/` and redeployed the
static site to GitHub Pages. That stopped holding. Nothing could be
queried, so the pipeline re-read every Story file each build, and
search and Topic pages had nothing to stand on. The repository grew by
about 24 commits a day. The Archive is now durable (ADR-0047) and needs
backups, staging and migrations, which git does not give.

## Decision

- **Supabase Postgres is the system of record**: a prod project and a
  staging project, free tier, Paris region (eu-west-3). The pipeline
  stays on GitHub Actions (free while the repository is public) and
  writes to Postgres. The repository holds code only.
- **A Story is a JSONB document plus indexed columns.** The document is
  the Story in its `@prisme/domain` shape, unchanged, so the import is
  lossless and the domain types stay the contract. The columns are what
  gets queried: `id`, `story_day`, `slug` (unique, like the one-file-per-
  slug namespace before it), `title`, `topic_id`, `ever_in_edition`,
  `founded_at`, `newest_at` and `ingestion_closes_at`. Every column is a
  projection the Store writes from the document with the domain
  functions. The document is the truth; no column is edited by hand.
  - **No stored status.** A Story freezes when its window closes, with
    no write (ADR-0027), so a `status` column would go stale. Live means
    `ingestion_closes_at` is still ahead.
  - **No Article table and no search column yet.** A feature that needs
    one adds it by migration (search, #274).
- **Topics, redirects, the current Edition and build records** get
  their own tables. The current Edition is one row (`builtAt` and the
  ordered Story ids of Tout, Brûlant and Top), replaced by each build.
- **No past Editions are kept.** Prisme is a live aggregator, not a
  daily paper. No surface reads a past Edition, and the Archive is
  reached through search and Topic pages. Build records (stage status,
  timings) give the failure rate.
- **A private schema** holds the classification cache, the teaser cache
  and the Membership-refusal ledger. Teaser text never leaves it
  (ADR-0003).
- **Two database clients, no public access.** Supabase's HTTP API (the
  Data API) is turned off in both projects, and RLS is on for every
  table with no policies. The Worker reads through Hyperdrive with a
  read-only role that has no grant on the private schema. The pipeline
  and `pnpm merge-stories` use a writer role. The `anon` and
  `service_role` keys are never used. The first feature that needs a
  write from the outside (push tokens, followed Topics) brings its own
  scoped role.
- **The Store is the pipeline's one seam to storage**: every read and
  write goes through it, with a file version for tests and a Postgres
  version for builds. It loads only the Stories a build needs, not the
  whole Archive.
- **Builds publish automatically, with no review**, once an hour. With
  about 24 builds a day, reviewing each one is not realistic. A mistake
  lasts at most until the next build, and readers can report errors.
- **A Cloudflare Cron Trigger starts the build** by dispatching the
  GitHub workflow with a token scoped to this repository's Actions.
  GitHub's own scheduler drops most hourly slots, and the earlier
  cron-job.org trigger held a broader token on a third party.

## Considered Options

- **The git repository as the database** (Prisme's first approach,
  2026-10-06): dropped. Nothing could be queried, the pipeline re-read
  the whole Archive every build, the repository grew by every build,
  and there were no backups but git history.
- **Cloudflare D1**: one vendor with the Worker and no connection
  pooling to run, but SQLite's full-text search has no French stemmer,
  and it ties the data to Cloudflare.
- **Neon**: Postgres too, and a close second. Supabase was preferred for
  its dashboard and for the auth it offers later features.
- **A stored Live/Frozen status**: rejected. It changes with the clock,
  not with a write, so it would need a job to keep it true.
- **Hourly Edition snapshots** (past Editions kept, thinned to daily):
  rejected. Nothing reads them, and the Archive is Stories, not
  Editions.
- **A PR per Edition with a human merge**: rejected once Editions became
  living documents. It would block updates or need a dozen reviews a
  day.

## Consequences

- A data-shape change is a schema migration, reviewed in a PR and
  applied to staging first (ADR-0047).
- The free tier caps the database at 500 MB and pauses a project after
  7 days without activity. The hourly build keeps prod awake; staging
  may pause.
- "What did the home show at 14 h yesterday" has no answer any more.
  Git history keeps the answer for the period before the cut-over.
