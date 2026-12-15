# Prisme

Prisme shows each day's front-page news from the major French outlets, and how each political leaning covers it. The UI is in French and code/domain names are in English.

## Language

### Outlets and leanings

**Outlet**:
A widely read French general-news publisher whose Front page and Articles Prisme reads (e.g. Le Monde, Le Figaro). Outlets are chosen for readership or editorial significance, never to balance Leanings.
_Avoid_: Source, newspaper, media, publisher

**Leaning**:
The political position assigned to an Outlet: Gauche, Centre gauche, Centre, Centre droit or Droite. It belongs to the Outlet, never to an individual Article.
_Avoid_: Bias, prism, side, orientation

**Front page**:
The Articles an Outlet puts forward as "à la une" at a given moment. Prisme marks Front-page Articles only when the Outlet declares them as such; it never infers the Front page from recency.
_Avoid_: Homepage, headlines, top news

### Articles and stories

**Article**:
A single piece published by one Outlet. Prisme links to it on the Outlet's website.
_Avoid_: Post, item, link

**Opinion piece**:
An Article that argues a position (editorial, column, op-ed) rather than reporting news. It counts toward Coverage and informs Summaries (ADR-0011); it never supplies a Story's image.
_Avoid_: Editorial, tribune (as a generic term)

**Kind**:
The classification of an Article: news, opinion, live or not_news. The Decision model assigns it from the headline and teaser. A not_news Article never reaches the Edition; an Opinion piece counts toward Coverage like any other Article (ADR-0011).
_Avoid_: Type, category, tag

**Decision model**:
The cheap language model Prisme uses to assign each Article its Kind and Section.
_Avoid_: Classifier, judge, AI (alone)

**Undated Article**:
An Article whose Outlet's feed carries no publication time. Prisme stamps it with the exact instant of its collection (ADR-0007) — its URL's Publication day serving only as a freshness guard — and marks it `datedAtCollection`; the UI shows the stamp as received.
_Avoid_: Dateless, missing date, guess

**Publication day**:
The day an Article was published, when that is all Prisme knows about when it appeared. In an Undated Article's URL it serves as a freshness guard (ADR-0007), never as a dating source.
_Avoid_: Timestamp, exact date

**Story**:
A precise news event, or the directly connected chain of developments on one, made up of the Articles that report on it. A Story holds a fact, never a theme: Articles on the same broader topic but a different fact belong to their own Story. National and international news are both in scope. A Story's id and slug are fixed when it is created and never change.
_Avoid_: Topic, cluster, event, subject, theme

**Topic**:
A thread of Episodes: one event followed across days — not a theme (theming is the Classification's Section) and not a recurring format (whether "PSG matches" merge is a deferred product question). A Topic exists from two Episodes, like a Story exists from two Articles (ADR-0015); every Story still carries its Topic key for life — the Episode it continues, or its own id as a prospective key at founding. Topics resolve before the Title pass, so the pass's episode context is only fed a Jev-confirmed thread, with its label. Assignment at birth: the lexicon proposes (`bestEpisodeMatch`, within the age window), Membership disposes (the `sameSubject` question, whole thread vs whole birth). The Topic id is the founding Story's id (internal join key); the registry, `data/topics.json`, lists only confirmed Topics, each with a short display label (two or three words from the thread's own headlines — « Mobilisation lycéenne » — computed at confirmation) and a public slug derived from that label, in its own namespace (ADR-0024). No UI reads Topics yet (ADR-0024).

**Story title**:
The neutral French name of a Story, written by the Title pass (ADR-0023) — never by the Grouping model. Distinct from any Outlet's headline. A Live Story's title may change while it gains Articles; a Frozen Story's title is immutable, like its slug.
_Avoid_: Story headline

**Episode**:
A later Story covering the same news event as an earlier one — the day-by-day continuation the reader follows from titles alone. A Story's Ingestion window closed, or the new development is a distinct fact: a new Episode is born (ADR-0017, ADR-0018), and the Title pass is shown the previous Episode's title — when its thread is confirmed, with the Topic's label — so the new one carries what changed (ADR-0023, ADR-0024).
_Avoid_: Follow-up, part 2, sequel

**Live Story**:
A Story whose Ingestion window is open — at most 12 hours have passed since its newest Article, once that is later than 24 hours from the founding, and never more than 72 hours from the founding (ADR-0027, ADR-0033). Live Stories can gain Articles and appear in the Editions' windows (ADR-0022).
_Avoid_: Active story, open story

**Frozen Story**:
A Story whose Ingestion window has closed — silent past its 24-hour floor plus 12 hours, or past its 72-hour ceiling. It no longer ingests and is never modified again; it stays visible in an Edition's window while its Articles are recent enough, and once it has entered the Edition its page stays published. A Frozen Story that never entered the Edition is deleted at the end of each run (issue #75).
_Avoid_: Archived story, closed story, expired story

**Grouping model**:
The cheap language model Prisme uses each build to assign new Articles to live Stories or start new ones. It never writes titles (ADR-0023).
_Avoid_: Clustering, matcher, AI (alone)

**Title pass**:
The cheap language model call, one per build after Grouping resolution, that writes every Story title — births and, for Stories that gained Articles, retitles. The only place a Story title is ever written; a failed pass fails the build (ADR-0023).
_Avoid_: Titling model, retitle job

**Membership check**:
A yes/no check that decides whether an Article joins the Story the Grouping model matched it to, or whether a proposed new Story carries the same event a live Story already has (the birth guard, ADR-0030).
_Avoid_: Verification, noul check

**Unassigned Article**:
An Article this build matched with no Story: refused by a Membership check, mis-targeted, or left unmatched by the Grouping model. It is written to no Story file, so the next build presents it again as fresh. No Story is ever born from fewer than two Articles or fewer than two Outlets (ADR-0015, ADR-0027).
_Avoid_: Orphan (use unassigned), rejected article, floating article

**Section**:
The part of the news a Story belongs to: Politique, International, Économie, Société, Sport, Culture, Sciences/Tech, Faits divers. A Story's Section comes from the Sections of its Articles. Shown as a label, never a filter.
_Avoid_: Category, rubric, topic

**Edition**:
A rolling window over all Stories — frozen ones included — re-ranked at every build. À la une offers it as three sorts (ADR-0041): Tout (`/nouveau/`) is the last 24 hours by founding instant, ranked latest-first, uncapped — the window is the cap; Brûlant (`/`, the home and only indexed page, ADR-0039) re-ranks that same 24-hour pool by the double-decay feed key, capped at 25 Stories (ADR-0038); Top (`/top/`) ranks the pool by Coverage counted inside the window, capped at 25. A Story stays while Outlets keep reporting it inside the window, then sinks and disappears — by decay, never by a clock (ADR-0027). Summaries are rationed to the top-ranked Stories, never visibility (ADR-0022).
_Avoid_: Issue, digest, daily, run

**À la une**:
The page the Editions live on — the h1 on every sort page, whatever the select is set to. The sort (Tout, Brûlant, Top) is a setting of that one page, never a second page name; back links always say « À la une » (ADR-0028, amended by ADR-0039).
_Avoid_: Home page, dashboard, the window names as page titles

**Tout**:
The chronological sort of À la une: every Story whose founding Article falls within the last 24 hours, newest first, uncapped — the window is the cap, the one list where scrolling to the end means having missed nothing (ADR-0029, widened to 24 h by ADR-0040; renamed Nouveau by ADR-0041, then Tout by its amendment). Successor of « En direct » and of the per-reader « Nouveau » marker (ADR-0020).
_Avoid_: Live feed, newsfeed, breaking news

**Brûlant**:
The default sort of À la une and the home page: the last-24-hours pool — every Story with an Article in the window — re-ranked by in-window Coverage halved every six hours since the Story's newest in-window Article, then halved every eighteen hours since its founding (ADR-0036, its key extended and its name « Le fil » retired by ADR-0041), capped at the 25 best-ranked Stories (ADR-0038). Coverage makes a Story last, silence and age sink it.
_Avoid_: newsfeed, personalized feed, algo feed, hot list

**Top**:
The coverage sort of À la une: the last-24-hours pool ranked by in-window Coverage alone — how many Outlets treat each Story — capped at 25 (ADR-0038; renamed by ADR-0041 as the successor of « Aujourd'hui »). Where the press's weight lies, independent of recency inside the window.
_Avoid_: Ranking, leaderboard, most-read

**Story day**:
The one Publication day (Europe/Paris) a Story belongs to — the day of its founding Article, fixed when the Story is created. It keys the Story's address, its archive page and the Episode age window; which Articles may join is governed by the Ingestion window, not by the day (ADR-0026, ADR-0027).
_Avoid_: Story date, day of the story

**Story address**:
Where a Story is published, from its Story day and slug: its page `/<storyDay>/<slug>/`, its data `/<storyDay>/<slug>.json` (the page's sibling, ADR-0044), its **Share card** `/<storyDay>/<slug>.png` (ADR-0046), and the bare `<storyDay>/<slug>` key the app caches it under. The contract between the web build and the app (ADR-0043): both read it from `storyAddress` in `packages/domain`, never from a template, and a build test pins that the site emits there. One exception: merge redirects (`RedirectPath`) spell the address of a dead Story by hand. Fixed for life, like the slug and the Story day.
_Avoid_: Story URL (only for the absolute `https://leprisme.info/…` form), story path

**Ingestion window**:
The period, from a Story's founding, during which the Story still accepts Articles: `[founding, min(max(founding + 24h, newest + 12h), founding + 72h)]` in instant arithmetic, where the founding instant is the earliest `publishedAt` among its Articles and the newest its latest (ADR-0027, ADR-0033). Every Story gets at least one full day; while coverage continues, each new Article extends the Story by 12 hours — but no Story ingests past 72 hours from its founding, however continuous the coverage. A silence longer than the extension, or the ceiling, closes the Story, permanently.
_Avoid_: Grace period, closing time, 06:00 rule

**Summaries budget**:
The at-most-20 top-ranked Stories per build that gain a Summaries call — and only when a Story grew at least 25 % since its last pass, or has never been summarized (ADR-0022, ADR-0027; derived from the Gemini free tier's daily quota). A Story outside the budget, or below the growth gate, keeps its existing summary as-is.
_Avoid_: Edition size, story cap

**Archive**:
A dated page (`/archives/<date>/`) rendered at build time from the permanent Story files of that day — the day's record, not a snapshot of the Edition.
_Avoid_: Snapshot, backup

**Coverage chronology**:
The stacked chart on the Story page (reader-facing: « chronologie de couverture »): the Story's whole life — first→last Article — in hourly bins while the span stays within 48 hours, Paris-day bins beyond, each bin split per bord (gauche, centre, droite). The axis never runs shorter than a day, so a fresh Story's burst reads at the right end of a 24 h ribbon. The bins are computed by the pipeline and embedded in the Story (issue #186) — the web page and the app render them, never re-derive the math. Prerendered SVG, identical for every reader; every Story page has one (ADR-0032).
_Avoid_: Activity sparkline, histogram, chronologie

**Trending Story**:
A Story in the Edition that the returning reader is shown as « Faits nouveaux » because the Summaries pass re-synthesized it after the version that reader last read — the recorded fact (`summarizedAt`), however long the absence (ADR-0029 as amended by ADR-0031 and ADR-0045). Reading means opening the Story; seeing it in a list does not count. Uncapped; a Story the reader has never opened never trends, and opening it again clears the mark.
_Avoid_: Rising story, hot story, viral

### Reading a story

**Prism**:
A Story seen through every Leaning at once: its Coverage, its Articles (one group per Outlet, newest first), its Summaries per Coverage group and its Differences. Its reading rules — the Article grouping, the Summary tab that opens first, « Non couvert par … » — live in `packages/domain` (`prism.ts`); the web and the app lay them out, never re-derive them.
_Avoid_: Analysis, breakdown

**Story overview**:
A Story at a glance: its Coverage, Exposition, reporting Outlet count, Blindspots, cover image and founding instant, read in one pass from its Articles and the Outlet config (`storyOverview` in `packages/domain`). Every card, hero and Story page header on the web and in the app shows it; they lay it out, never re-derive it.
_Avoid_: Story stats, card data, story meta

**Coverage group**:
The three-camp grouping of Leanings that Coverage, Blindspots and Summaries work in: Centre gauche counts with Gauche and Centre droit with Droite. The granular Leaning is what the UI shows per Outlet; the group is what the counters and tabs speak in.
_Avoid_: Bucket, camp, bloc

**Coverage**:
How a Story's reporting is distributed across Coverage groups and Outlets: the number of Outlets reporting the Story (each with at least one Article — news, live or Opinion, ADR-0011), counted per Coverage group.
_Avoid_: Distribution, reach, share

**Reach**:
The raw monthly audience figure recorded for an Outlet in its config, with its source and date. A sourced fact, not a judgement: monthly web visits for every Outlet, ACPM-certified where the Outlet is certified, otherwise a flagged estimate (Semrush via Hypestat). The unit is declared so the comparability rule stays checkable.
_Avoid_: Audience (alone), traffic, popularity

**Exposition**:
A Story's Reach-weighted share per Coverage group: each reporting Outlet weighs the square root of its Reach, and a group's Exposition is its sum over the Story's total. A second reading of the same coverage bar, chosen by the reader; never a replacement for Coverage, which stays the default. Computed only when every reporting Outlet has a Reach.
_Avoid_: Weighted coverage, audience share, influence

**Blindspot**:
A Coverage group with no Outlet at all on a Story that the two other groups both report — not even an editorial (ADR-0011). The Story everyone covers except them. Shown as a badge; one badge per absent group.
_Avoid_: Gap, missing coverage

**Summary**:
A short, bullet-point account of a Story as told by the Outlets of one Coverage group.
_Avoid_: Digest, recap, abstract

**Differences**:
A comparison of how the Leanings treat a Story: exactly one treatment bullet per covered Leaning — its media's angle, vocabulary, emphasis, and what it leaves out — read side by side.
_Avoid_: Contrast, comparison, diff

### Images

**Share card**:
The Prisme-made image a Story page offers to link previews and search results: the **Story** title and its **Coverage** bar with the wordmark, in place of any Outlet photo, so no platform copies an **Outlet**'s image because of Prisme (ADR-0046). One per Story page, made only from Prisme's own data.
_Avoid_: OG image, preview image, social card, thumbnail

**Photo credit**:
The photographer or agency a feed names for an **Article**'s image (« KENZO TRIBOUILLARD/AFP »), kept verbatim after cleaning and absent when the feed names no author. The line shown on the photo is « <Photo credit>, via <Outlet> », or « <Outlet> » without one (ADR-0046).
_Avoid_: Caption, legend, image source

**Withdrawn image**:
An **Outlet** image Prisme no longer displays because a rights holder (the photographer, the agency or the Outlet) objected. Withdrawal is a display decision: the **Article**, its headline and its link stay in the **Story**, and the Story's cover falls to its next image or to the placeholder mark. An image is withdrawn by its exact URL. When an Outlet objects to all its images, they are hidden, not withdrawn one by one. Lifting a withdrawal shows the image again (ADR-0046).
_Avoid_: Takedown, removed image, deleted image, blocked image

**Image permission**:
Where an **Outlet**'s authorization to display its images stands: not asked, requested, negotiating, granted or refused, with the date of the latest status. The editor's own record, kept for App Review and never published. A refusal hides the Outlet's images; a negotiation must not (ADR-0046).
_Avoid_: Image license, image rights, consent
