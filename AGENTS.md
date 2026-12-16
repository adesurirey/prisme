## Start here

New to the repo? Read in order: `GLOSSARY.md` (terminology), then the ADRs in `docs/adr/` for the area you're working in (why the rules below exist; list the folder, the filenames say what each one decides), then the domain doc matching your task. The rest of this file tells you how to work.

Recording or changing a decision: follow `docs/adr/README.md`, which overrides any skill's generic ADR format. Every ADR describes a decision that's true today: edit it in place when the decision is refined; write a new ADR and delete the old one when the decision is replaced. Never add "Amended by" notes.

## Workflows

### Issue tracker

Issues are tracked in this repository's GitHub Issues via `gh`. See `docs/agents/issue-tracker.md`.

### Domain docs

single-context. See `docs/agents/domain.md`.

Adding an Outlet to the Edition (élargissement issue, `prd` + `ready-for-agent`): follow the `add-outlet` skill (`.agents/skills/add-outlet/SKILL.md`) — dossier, typed config, tests, verification and PR in one pass.

Withdrawing an Outlet image or hiding an Outlet's images (a photographer, agency or Outlet objects), and asking Outlets for image permission (request template, outreach order, correspondence archived outside the repo): follow `docs/runbooks/outlet-images.md`.

Brand (name, catch line, mission, voice): `docs/brand.md`. Read it before writing or changing any user-facing copy — taglines, page titles, meta descriptions, badges, legal pages.

Outlet Leanings and their sources: `docs/research/outlet-leanings.md` (the research behind the typed config in `packages/domain/src/outlets.ts`). Read it before changing an Outlet's Leaning, adding or removing an Outlet, or answering "why is this media classed there?".

Article classification (Kind and Section): `docs/research/decision-model-benchmark.md` (the benchmark behind the Decision model in `pipeline/src/decision-model.ts`). Read it before changing the classification prompt or criteria, swapping the model, or re-grading. The labeled pairs live only in the gitignored `.benchmark/` cache; the committed labels file carries ids and URLs — feed text never enters the repo (ADR-0003).

## Conventions

### Commits — Conventional Commits

Every commit message uses the [Conventional Commits](https://www.conventionalcommits.org/) format:

```text
<type>(<scope>): <imperative summary>

[body: what and why, wrapped at ~72 chars]

[footer: Closes #<issue>, when applicable]
```

- Types in use here: `feat`, `fix`, `chore`, `docs`, `test`, `refactor`. Scope is optional; when used, name the package: `pipeline`, `web`, `domain`, `data`, `ci`.
- Subject line imperative, lowercase first word, no trailing period.
- Generated files still get real commits — `data/` is the database until #267 (ADR-0048), so pipeline runs commit as `data: update edition (<UTC timestamp>)`.

### Repo layout & commands

pnpm monorepo. Run everything from the repo root:

- `pnpm edition` — run the pipeline: fetch all Outlet feeds and write the archive under `data/` (until #267, see ADR-0048). Same command locally and in CI. In CI, the hourly trigger is an external cron-job.org job POSTing to the `workflow_dispatch` API (`.github/workflows/edition.yml`, `schedule:` kept commented out as fallback — GitHub's scheduler dropped most hourly slots).
- `pnpm verify` — re-check the Outlet config evidence: feed status, item count, time covered, image presence next to each Outlet's Image permission status, TDM reservations (feeds and TDM probes only; prints stats).
- `pnpm test` — all packages (vitest for domain/charts/format/pipeline/web, jest-expo for `mobile`).
- `pnpm typecheck` — all packages (tsc + astro check).
- `pnpm --filter @prisme/web build` — build the static site (needs `data/` to exist; run `pnpm edition` first).
- `pnpm benchmark:export` / `pnpm benchmark:grade` — sample headline+teaser pairs for hand labeling, then grade the decision models against the labels (grade needs `OPENROUTER_API_KEY` in env).
- `pnpm backtest:episodes` — replay the episode mechanism (`bestEpisodeMatch`) over the `data/` archive and print every proposed episode link with its score; free, no API — the grading tool for episode links and Topics (ADR-0023, ADR-0024).
- `pnpm replay:topics` — **paid** (live Membership calls): replay the archive through the production topic resolution (`resolveTopics`) and print every check with its verdict; grades the Topic mechanism and compares Membership models (`docs/research/topics-model-comparison.md`), raw transcripts in `.benchmark/topics/`.
- `pnpm merge-stories <base-slug> <absorbed-slug>` — manual merge when the Grouping model split a Story you judge should be one: the Base (first argument) survives whole — slug, id, title, Summaries, Topic — and the absorbed Story gives it its Articles and dies; the next edition run re-summarizes the merged set. Free, no API. Refuses cross-day and frozen-base merges unless `--force`; writes a redirect entry in `data/redirects.json` for the dead URL (every Story page is kept, ADR-0005); `--dry-run` prints the plan, `--yes` skips the confirm; never commits (prints the git command).

Packages: `packages/domain` (shared types and the sourced Outlet config), `packages/charts` (pure chart math and labels), `packages/format` (Paris-clock date and headline formatting), `pipeline` (collector, `tsx`), `web` (Astro + React), `mobile` (Expo + React Native app, jest-expo).

### Tests

Add tests for changes to `packages/domain` (typed config, domain types) and `pipeline` (collector logic) — vitest, colocated. `mobile` tests colocate the same way under jest-expo + @testing-library/react-native (vitest cannot run RN). UI copy tweaks in `web` don't need tests; layout or component logic does. Run `pnpm test` before committing.

### Hard rules from the ADRs

- **Never commit or publish teaser or outlet text.** Teasers exist only in memory and in the private, gitignored teaser cache (`.cache/teasers.json`, ADR-0003). Nothing in `data/`, the site or the app may contain feed description text; if a diff shows teaser-like content in `data/`, stop and fix before committing. The one feed field stored beside the image URL is the cleaned `<media:credit>` (Photo credit, ADR-0046); media captions, descriptions and titles are never read.
- **Never run paid commands without the user's explicit consent.** Paid: `pnpm edition` (classification and summary APIs, real money), `pnpm benchmark:grade` (OpenRouter). Free, no consent needed: `pnpm verify` (feeds and TDM probes only), `pnpm test`, `pnpm typecheck`.
- **Leaning belongs to Outlets, set by hand** in config, backed by sources (ADR-0001). Never classify Articles by Leaning.
- **The UI is French; code, data keys and domain names are English** (GLOSSARY.md).

### Data is durable

The Archive is the product's memory: every Story page that ever entered the Edition must stay reachable (ADR-0005, ADR-0042), so `data/` is never wiped or rebuilt from scratch (ADR-0047).

- **A data-shape change ships as a forward migration**, in the same PR as the change — a domain type, a stored field, a Story file, a published artifact. While the data is files: a reviewed one-off transform script, dry-run first, run on the real archive only after the user has read it. Once the data is in the database: a schema migration.
- **Never wipe.** A changed algorithm applies from the next build on; past data keeps the shape and values it was written with, unless a migration says otherwise.
- **A tolerant reader is allowed only while its migration is in progress** — the window between shipping the reader and finishing the migration. Delete it in the PR that completes the migration.
- **API changes are additive within a version**: new fields and endpoints only. A removal or a change of meaning needs a new version, and installed app versions keep working against the old one.
- **`data/classifications.json` is part of the Archive.** Article ids are content-based; changing the id scheme is a data-shape change, so it ships with a migration that re-keys the cache.
