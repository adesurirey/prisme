# The app reads a versioned API served by the Worker

Decided 2026-12-17 (issue #258, spec #256). Rolling out through #266:
until it ships, the app reads `/edition.json`, `/outlets.json` and the
Story `.json` siblings of the static site, which are retired once the
TestFlight builds read v1.

The mobile app (Expo, iOS and Android) reads the Edition and its
Stories at runtime. It first read static files published beside the
site's pages, which held only while the app shipped in lockstep with
the site. Once the app is in the stores, old versions stay installed
after a deploy. Static files also cannot answer a search or accept a
write.

## Decision

- **The Worker serves the app's API at `/api/v1/…`**, on the site's own
  origin: `/api/v1/edition`, `/api/v1/outlets` and
  `/api/v1/stories/<storyDay>/<slug>` (ADR-0044). Search, Topic and
  widget routes join the same contract when their features ship.
- **No second shape.** Responses are `@prisme/domain` types, unchanged:
  the app and the site type the same objects, and nothing is trimmed or
  re-bundled per client.
- **Only what the HTML renders is published** (ADR-0003). Never
  published: the classification cache, the teaser cache, the refusal
  ledger, the Topic registry until a page renders it (ADR-0024), the
  redirect registry and the Image permission record (ADR-0046).
- **The pipeline computes, the clients render.** Derived data the pages
  show (Coverage chronology bins, ADR-0032) is computed once by the
  pipeline and embedded in the Story. The app and the site never
  re-derive it.
- **The app fetches with `If-None-Match` and disk-caches the last good
  response**: it renders instantly, revalidates in the background and
  keeps the old copy on failure. `builtAt` is the honesty stamp. The
  Edition client is the app's single data seam.
- **Caching follows the pages** (ADR-0004). The Edition, the Outlets and
  every Story in the hot set ship as static files with the hourly
  deploy, from the same build as the HTML. A Frozen Story outside it is
  read from Postgres and cached at the edge for a day.
- **Every v1 response carries `Prisme-Minimum-App-Version`.** An app
  below it shows « mettez à jour ». Responses never vary on the app's
  version, so the edge keeps one copy. The app sends its version for
  logs only. The first store build must read the header: without it,
  Prisme could never ask those users to update.
- **Compatibility starts at the first store release (#234).** Until
  then there is no installed app to protect, and the contract changes
  freely. From that release on, changes are additive within v1, and a
  removal or a change of meaning gets a new path (ADR-0047). How long an
  old version stays up is decided when a new one is needed.

## Considered Options

- **The static site as the app's API** (`edition.json`, `outlets.json`
  and a `.json` beside each Story page, 2026-11-09): dropped. It worked
  only in lockstep with the app, and it could not answer a search or
  accept a write.
- **The app reading Supabase's HTTP API directly**: rejected. The
  database schema would become the app's contract, every table would
  be one policy away from public, and the edge cache would sit out.
- **A version that varies the response by the app's version header**:
  rejected. It splits the edge cache into one copy per version, for no
  gain while changes are additive.
- **No version in the path until one is needed**: rejected. Adding it
  later is itself the breaking change it exists to avoid.

## Consequences

- Freshness is the Edition's: the hourly build plus the deploy of the
  hot set.
- Per-user payloads, push fan-out and widget refresh now have a server
  to run on. Each arrives with its own decision.
