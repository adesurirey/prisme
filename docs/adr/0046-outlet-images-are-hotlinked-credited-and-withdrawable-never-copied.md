# Outlet images are hotlinked, credited and withdrawable — never copied

Decided 2026-12-14 (issue #239, PRD #238). Builds on ADR-0003 (Outlet
material is never stored) and ADR-0043 (the static site is the app's
API). Amends ADR-0044: the Story's Share card ships beside its page and
JSON.

This ADR grows with PRD #238. Each of its layers adds its own section
below: never copy and the Share card (issue #239) come first. Photo
credits, withdrawal and the permission record are appended by later
tickets.

## Context

85 % of archived Articles carry an image, most of them press-agency
work (AFP, Reuters, Getty, SIPA…). Prisme never stores them: the feed's
image URL is kept and the reader's browser or app loads the photo from
the Outlet's own server (ADR-0003, ADR-0043).

That base is legally sound only as long as nothing is copied. EU case
law treats embedding a freely accessible file, without bypassing a
technical restriction, as no new communication to the public (CJEU
Svensson C-466/12, BestWater C-348/13, VG Bild-Kunst C-392/19). Copying
the file and reposting it is one (Renckhoff C-161/17). Source: a legal
risk review of 13 Dec 2026, a risk analysis and not legal advice.

Until issue #239, every Story page declared its cover Outlet photo as
its og:image, its twitter:image (large card) and its NewsArticle JSON-LD
image. Facebook, X, LinkedIn, WhatsApp, iMessage and Google then copied
the photo onto their own servers as the preview of a Prisme page:
exactly the copy the case law warns about, caused by Prisme's metadata.
Prisme also competed in search results with the Outlet's own photo.

## Never copy

An Outlet image reaches a reader only as a hotlink: the exact URL the
feed gives, requested by the reader's browser or app from the Outlet's
server. Nothing Prisme runs ever holds the file.

- **No proxy, resizer, server cache or optimizer.** No Astro `<Image>`
  or `/_image` endpoint for remote images, no generated `srcset`
  derivatives, no CDN image rewriting, no build-time download. A future
  "performance" change of that kind is a legal regression, not a tweak.
- **No referrer stripping.** No `referrerpolicy` attribute and no
  referrer meta: the image server sees where the request comes from, so
  the Outlet's hotlink rules apply to Prisme like to anyone.
- **A refusal from an image server stands.** A blocked or failed hotlink
  shows the placeholder mark. Prisme never retries it through another
  route, another referrer or a copy.
- **No Outlet image in head metadata.** Share and search metadata
  (og:image, twitter:image, JSON-LD images) name Prisme-made cards only,
  on the site origin.
- **No Outlet photo in store screenshots, ads, social posts or press
  kits.** Those assets are copies made by Prisme. Release and marketing
  work shows Stories with the placeholder mark or with Share cards,
  never with a hotlinked photo captured on screen (applies to the store
  listings of #234).

The build-output suite guards the web half on every CI run: no page
declares a third-party image in its head, no `referrerpolicy` attribute
or referrer meta ships, and every remote `<img>` points at an Article's
feed image URL byte for byte, with no optimizer path and no `srcset`.

## Share card

Each Story page declares a **Share card** instead of any photo: a
Prisme-made 1200×630 PNG holding the Story title (wrapped, capped with
an ellipsis), its Coverage bar in the Couverture reading with the three
group legends and the media count, the wordmark and the site name.

- **Prisme's data only.** No Outlet photo, logo, name or headline, and
  no color but the three Coverage group colors (docs/brand.md).
- **Published beside the page**, at `/<storyDay>/<slug>.png` (the
  `card` of the Story address), following the per-Story artifact
  convention of ADR-0044. It is built from the page's own path set
  (`storyStaticPaths`), so pruned and merged Stories leave no orphan
  card.
- **Rasterized at build time** the way the brand card is: SVG text in
  the system sans stack, no font files, rasterized with sharp. The
  rasterizer measures nothing, so the title is wrapped against
  Helvetica Bold widths with a safety margin.
- **Declared with its size and alt.** og:image, og:image:width/height
  and og:image:alt, twitter:image (large card) and twitter:image:alt,
  and the NewsArticle JSON-LD image all name the card. The alt is the
  title plus the Coverage said aloud, the same words as the page's bar.
- **Other pages keep their Prisme cards**: the brand card by default,
  the chart card on the classement page. Every card is 1200×630 and
  declares its size and alt.
- **The app shares the page URL**, so its share pill now spreads the
  Share card too, with no app change.

### Considered options

- **Keep the cover photo as og:image, credited.** Rejected: a credit
  does not stop the platforms' copy. The copy itself is the problem.
- **Declare no og:image on Story pages.** Rejected: platforms then pick
  an image from the page themselves (often the hero photo), and a bare
  preview loses the Coverage that makes a Prisme link worth sharing.
- **One generic brand card for every Story.** Rejected: safe, but a
  preview that says nothing about the Story or its Coverage.
- **Render cards on request.** Rejected: there is no server
  (ADR-0043). Build-time cards follow the page's lifecycle for free.

### Consequences

- Each build renders one card per Story page, as a palette PNG of
  about 32 KB. Measured on the 2,334-page archive of 14 Dec 2026: the
  site build grows from about 50 s to about 90 s, and the artifact by
  about 75 MB.
- Search results show the card, not a photo. Prisme gives up
  photo-rich results and stops competing with the Outlet's own photo.
- CI renders the text with the runner's fonts, so glyphs differ
  slightly from a macOS build. The wrap margin keeps them on the card.
- Previews already cached by the platforms keep the old photo until
  they expire or are re-scraped. Nothing in the repository can purge
  them.
