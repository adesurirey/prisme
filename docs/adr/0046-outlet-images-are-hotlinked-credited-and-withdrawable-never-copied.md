# Outlet images are hotlinked, credited and withdrawable — never copied

Decided 2026-12-14 (issue #239, PRD #238). Share cards stored in R2
since 2026-12-17 (issue #258), rolling out through #264: until it ships,
every web build renders every card from the page's path set
(`storyStaticPaths`).

Builds on ADR-0003 (Outlet material is never stored) and ADR-0049 (the
app's API). The Story's Share card shares its Story address with its
page and data (ADR-0044).

This ADR grows with PRD #238. Each of its layers adds its own section
below: never copy and the Share card (issue #239), the Photo credit
(#243), withdrawal (#244) and the Image permission record (#245).

## Context

85 % of archived Articles carry an image, most of them press-agency
work (AFP, Reuters, Getty, SIPA…). Prisme never stores them: the feed's
image URL is kept and the reader's browser or app loads the photo from
the Outlet's own server (ADR-0003, ADR-0049).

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
- **Published at the page's Story address**, `/<storyDay>/<slug>.png`
  (the `card` of the Story address), like the Story's data (ADR-0044).
- **Rendered once per change and stored in R2**: when the Story is born
  and whenever its title or Coverage changes. A Frozen Story's card is
  final. A merge re-renders the survivor's card and removes the absorbed
  one's.
- **Rasterized without font files**, the way the brand card is: SVG text in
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
- **Render cards on request.** Rejected: a card changes only with its
  title or Coverage, so a render per request pays the same work again,
  against the Worker's 10 ms CPU limit (ADR-0004).
- **Re-render every card in every build** (the first setup, issue
  #239): dropped. Cards were a third of the published files and a large
  part of each build's time (#251), to redraw images that had not
  changed.

### Consequences

- A card is a palette PNG of about 32 KB, so the 2,334 cards of
  14 Dec 2026 weigh about 75 MB in R2's 10 GB free tier.
- Search results show the card, not a photo. Prisme gives up
  photo-rich results and stops competing with the Outlet's own photo.
- CI renders the text with the runner's fonts, so glyphs differ
  slightly from a macOS build. The wrap margin keeps them on the card.
- Previews already cached by the platforms keep the old photo until
  they expire or are re-scraped. Nothing in the repository can purge
  them.

## Photo credit

Issue #243. A photographer's right to be named applies
however the image is loaded, so the Article keeps the author the feed
names for its image: its **Photo credit**.

- **One extra feed field, and only that one.** Six feeds carry
  `<media:credit>` (Le Monde, Le Figaro, L'Express, Le Point, HuffPost,
  Courrier international). The cleaned credit is stored on the Article
  beside the image URL, in `data/`. It is attribution, not Outlet prose:
  a name or an agency, « KENZO TRIBOUILLARD/AFP ».
- **Captions never are.** `<media:description>`, `<media:title>` and
  every other media text stay unread, like teasers (ADR-0003). A credit
  that reads as a caption is dropped by the length cap below, not stored
  truncated.
- **Which credit.** The one inside the same media element as the chosen
  image (or its `media:group`), otherwise the item-level one. An
  enclosure image takes the item-level credit.
- **Cleaned, never rewritten.** Entities decoded, markup stripped,
  whitespace collapsed, trimmed. Dropped when empty, when it holds no
  letter or digit (Le Point sends « - »), or past 80 characters (the
  longest real author line across the six feeds is 56). The case is the
  feed's own: Prisme does not tidy « KENZO TRIBOUILLARD/AFP ».
- **One rule says the line.** The credit line stays in the displayable
  image rule (`displayableImage`): « <credit>, via <Outlet> », or
  « <Outlet> » without a credit, and « , via <Outlet> »
  dropped when the credit already names the Outlet, case-insensitively
  (« JULIEN MUGUET POUR « LE MONDE » »). There is no « Photo : » label:
  the line is shown on the photo, which already says what it credits.
  French typography is set on the whole line, so every surface shows the
  same words.
- **Where the line goes** is not decided here: heroes, thumbnails and
  the app read the same `credit`.

### Considered options

- **Credit the Outlet alone, as before.** Rejected: AFP, Reuters or
  Getty work would carry the Outlet's name, which is wrong and misses
  the author the feed already names.
- **Prefix the line with « Photo : ».** Tried first, dropped in review:
  on the photo itself it only repeats what the placement says.
- **Store the caption too, to show it.** Rejected: it is Outlet prose,
  and ADR-0003 stops at the line between attribution and text.
- **Truncate a long credit.** Rejected: a cut credit names the wrong
  author. A credit too long to be one is dropped, and the Outlet is
  credited alone.

### Consequences

- Only Articles collected from now on carry a credit. No wipe: the
  Story files already published keep showing the Outlet alone, and
  Frozen Stories never change (ADR-0005).
- Whether an Outlet's own words (here, its photographers' names) may
  sit in `data/` is a judgment call, not a proof: the credit is a
  name, the image rights holder's due. Revisit it if an Outlet or an
  agency objects (withdrawal, issue #244).

## Withdrawal

Added 2026-12-14 (issue #244). The public Outlet shape carries the
image policy, and the site reads its Outlets from the published
Outlets (ADR-0049).

When a photographer, an agency or an Outlet objects, the editor
withdraws one image, or hides all of an Outlet's images, with a
one-line config change. The procedure, the 48-hour commitment and the
replies live in `docs/runbooks/outlet-images.md`.

- **An image policy per Outlet.** Each Outlet in the config carries
  `imagePolicy`: `display`, `shown` or `hidden`, and `withdrawn`, a
  list of **Withdrawn images** given by their exact absolute https URL.
  Every Outlet starts `shown` with nothing withdrawn. Config tests
  check that withdrawn URLs are absolute https URLs, unique per Outlet.
- **Applied at render time, by the one image rule.** `displayableImage`
  returns nothing for a hidden Outlet or a Withdrawn image, so the
  cover falls to the next candidate or to the placeholder mark. The
  Article, its headline, its link and the Coverage are unchanged. No
  Story file is edited, so Frozen Stories stay permanent (ADR-0005).
  Images keep being collected for every Outlet, so lifting the policy
  shows them again without recollecting anything.
- **Exact URLs.** The rule compares the feed's URL byte for byte. A
  photo served under several URLs (sizes, query strings) needs each
  one listed. An objection to all of an Outlet's photos is a hidden
  Outlet, not a long list.
- **A display rule, not an erasure.** The URL stays in the record:
  the Edition, the Story data and the Outlets (which list it) are
  published unchanged (ADR-0044, ADR-0049). A URL string in a data
  record displays nothing. Nothing else in the build carries it: no
  page, script, style, card or sitemap, and no island props either.
  The Story page's Article list receives the rule's answer instead of
  the raw Articles. The build-output suite asserts both halves on a
  fixture with a hidden Outlet and a withdrawn URL. A request to erase
  the URL from the record too goes to a lawyer. It is never met by
  stripping the published files ad hoc.
- **One published file for both surfaces.** The image policy is part of
  the public Outlet shape, so it ships in the published Outlets
  (`outlets.json`, ADR-0049).
  The site now reads its Outlets from that file too, not from the typed
  config. This supersedes issue #2's choice that the site not depend on
  the `data/` snapshot for Outlets: the site and the app apply one
  policy, from one file. A missing or invalid file fails the build;
  there is no fallback to the config. The pages that render the
  config's evidence (classement, méthode) still import the config.

### Considered options

- **Remove the image URL from the Story files.** Rejected: Frozen
  Story files are never modified (ADR-0005), installed apps keep their
  cached copies, and a later grant could not bring the image back.
- **Stop collecting the Outlet's images.** Rejected: it does not reach
  the Stories already written, and a grant would wait for new Articles.
- **Strip refused URLs from the published JSON.** Rejected: it breaks
  ADR-0049's "no second shape" and ADR-0044's "the Story as-is",
  for no legal gain, and the app already runs the same rule.
- **Keep the site on the config, with a test-only override of the
  Outlets.** Rejected: the fixture build would exercise a path that
  production never runs.
- **Match URLs loosely (ignore the query string, normalize).**
  Rejected: an exact match is predictable and reviewable in the diff;
  a looser one could withdraw a different photo.

### Consequences

- A withdrawal is one config line, reviewable in git and undone by
  deleting it.
- **Lag.** The pipeline writes `outlets.json` from the config on every
  edition run, before the build. A merge alone redeploys the site
  (web.yml) from the committed `data/`, which still holds the old file.
  So a config change reaches the site and the app once the edition
  workflow has run: merge, then trigger the edition workflow (or wait
  for the hourly run). Add up to a day for a Frozen Story page cached
  at the edge (ADR-0004), and installed apps' next Edition
  revalidation. All of it fits the 48-hour
  commitment on the legal page.
- A local site build after a config edit shows the old policy until
  `data/outlets.json` is regenerated by an edition run.
- App builds older than this change do not read the policy. The first
  store release must include it (#234).
- Hiding many Outlets thins the heroes: a sort whose first Story has
  nothing displayable opens with a card, as it already does.

## Image permission

Added 2026-12-15 (issue #245). Layer 4 of PRD #238.

Hotlinking is legally sound on its own (see Context), but two things
sit outside that reasoning. Apple's guideline 5.2.2 requires that the
authorization to display third-party content "be provided upon
request": Le Monde's and Le Figaro's feed terms, for one, restrict the
feed to personal use. And since loi n° 2026-1086 (in force 28 November
2026), an Outlet negotiating remuneration must not see its display
reduced during the negotiation (art. L.218-4-2 CPI). Without a record,
the editor cannot say which Outlets were asked, agreed or refused, and
nothing ties a refusal to what the site shows.

Each Outlet in the config carries an **Image permission**:
`imagePermission`, a `status` (`not-asked`, `requested`, `negotiating`,
`granted` or `refused`), the ISO `date` of the latest status, and an
optional short `note`. All 30 Outlets start `not-asked`. The request
template, the outreach order and the archiving rule live in
`docs/runbooks/outlet-images.md`.

- **Internal, never published.** `publicOutlets()` lists the public
  fields one by one and has no spread, so a field added to the config
  stays internal until someone publishes it on purpose. Neither
  `outlets.json`, nor the site, nor the app artifact carries the record:
  a negotiation is not made public. Tests assert it on the public shape,
  on the file the pipeline writes, and on every file of the fixture
  build.
- **A record, not a gate.** The status never decides by itself whether
  an image shows: an Outlet that was never asked keeps displaying its
  images, as before. The one lever stays the image policy of the
  Withdrawal section. The record only has to agree with it.
- **Config tests tie the record to the policy.**
  - `refused` ⇒ `display: 'hidden'`: a "no" can never coexist with
    displayed images.
  - `negotiating` ⇒ not hidden, to honor art. L.218-4-2. Withdrawing
    single URLs stays allowed: that is a photographer's or an agency's
    own claim, not a reduction aimed at the Outlet.
  - Every status other than `not-asked` carries a real ISO date.
  - The note stays one short line.

  The rules do not flip the policy: a refusal is a commit that records
  it and hides the images together, and CI fails if one half is
  missing.
- **Correspondence stays outside the repository.** The repository is
  public. The config holds status, date and a reference in the note
  (never the exchange itself, never a name or an email), and the
  emails, letters and written authorizations are archived privately.
  Prisme produces them on request for App Review (5.2.2).
- **`pnpm verify`** prints each Outlet's permission status next to its
  feed image presence. It reads the config: no new request.

### Considered options

- **Derive the policy from the status** (`refused` hides, others show).
  Rejected: a second way to change what the site shows, invisible in
  the policy's diff, and one that could hide an Outlet at the wrong
  moment (a negotiation) without a person deciding it. Two explicit
  facts that a test forces to agree are easier to review.
- **Gate display on a grant** (show images only for `granted` Outlets).
  Rejected: it would remove the images the product is built around
  while the legal base for hotlinking holds. The record exists to prove
  what was asked and answered, and to prevent the two legal mistakes.
- **Publish the statuses**, for transparency. Rejected: it would make a
  negotiation public (PRD #238, out of scope).
- **Keep the correspondence in the repository.** Rejected: the
  repository is public.

### Consequences

- Changing a status is a config edit like any other: `not-asked` to
  `requested` is one dated line, with no effect on the site.
- An Outlet that refuses needs two edits in one commit (its status and
  its policy). A forgotten half fails `pnpm test` rather than shipping.
- Statuses are the editor's own record. Nothing checks that an
  authorization exists in the archive: that is the runbook's rule.
