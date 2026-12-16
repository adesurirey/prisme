# The site is rendered with Astro on Cloudflare Workers, and the UI is React components

Rendering on Workers decided 2026-12-17 (issue #258, spec #256).
Rolling out through #263 and #265: until they ship, the whole site is
prerendered each build and served from GitHub Pages.

Astro handles pages, routing and data loading, and all UI is written as
React (`.tsx`) components rendered on the server. Only the interactive
pieces (Prism tabs, Coverage tooltip, the Article list's "Voir les N
autres articles" toggle) are hydrated as islands. This gives fast pages,
a crawlable URL with its own preview tags for every Story, and Summaries
that are indexable, while staying React + TypeScript.

## Decision

- **`leprisme.info` is served by a Cloudflare Worker** (free tier),
  through the Astro Cloudflare adapter, with Postgres read through
  Hyperdrive (ADR-0048).
- **What can still change before the next build ships as static files**
  (the hot set): the chrome pages (the three sorts, méthode, classement,
  mentions légales, 404), the page of every Story that is Live or in
  the Edition's 24-hour pool, and their API JSON (ADR-0049). Each hourly
  build deploys it. Static asset requests are free and unmetered, and a
  deploy replaces every file, so nothing is purged. Browsers and the app
  revalidate static files with their ETag.
- **Every other page renders on demand from Postgres**: Frozen Stories
  outside the pool, and the sitemap. A Frozen Story never changes, so
  its page and its API data are cached at the edge for a day (browser:
  5 minutes). A
  Withdrawn image or a template change reaches it within a day, inside
  the 48-hour withdrawal commitment (ADR-0046). The sitemap is cached
  for an hour, an unknown Story's `404` for 5 minutes.
- **Merge redirects are `301`s** served from the redirect table, cached
  for a day.
- **A future page outside the hot set** (a day page, a Topic page)
  renders on demand by the same rule.

## Considered Options

- **Everything prerendered on GitHub Pages** (the first setup): dropped.
  Every build rebuilt and re-uploaded the whole site, so build time and
  file count grew with the Archive toward Pages' 1 GB cap, and GitHub's
  terms forbid running an online business on Pages.
- **Everything rendered on demand**: every request would reach the
  Worker and count against the free tier's 100k dynamic requests a day,
  even when answered from cache. Static files are free.
- **A wider hot set** (the last 7 Story days): more free hits, but a
  bigger hourly deploy, for pages that no longer change.
- **Long edge lifetimes with a purge after each deploy or policy
  change**: more moving parts for a page that costs one render a day
  per data center.
- **Vercel or Netlify**: their free tiers rule out commercial use.
- **Cloudflare Pages**: Cloudflare steers new projects to Workers.
- **Vite + React SPA**: serves an empty HTML shell. It's poor for
  indexing and gives every shared Story the same link preview.
- **React Router v7 framework mode**: 100% React, but hydrates the
  whole page and ships far more JavaScript.
- **Next.js**: heavy for a site this size.

## Consequences

- Build time and static file count depend on the hot set, not on the
  Archive.
- A page renders in two places, the build and the Worker, from the same
  Astro components. A Frozen Story must render the same from either.
- The Worker's 10 ms CPU limit per request on the free tier bounds an
  on-demand render.
