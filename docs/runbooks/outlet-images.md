# Runbook: Outlet images — withdrawing, and asking permission

For the editor (directeur de la publication). Two jobs:

1. **Withdraw** an image when a photographer, an agency or an Outlet
   objects to one Prisme displays (steps 0 to 4 below).
2. **Ask permission** of the Outlets and keep the record
   (« Image permission »).

Why it works this way: ADR-0046, sections « Withdrawal » and « Image
permission ». Vocabulary: **Withdrawn image** and **Image permission**
in GLOSSARY.md.

**The commitment: removed within 48 hours of receipt**, on the site and
in the app. The legal page (« Images et demandes de retrait ») promises
it publicly. Requests arrive at the editor's contact on that page.

## 0. Before anything: is it a negotiation?

An Outlet asking to **negotiate remuneration** (droits voisins des
éditeurs de presse, art. L.218-2 CPI) must not see its display reduced
during the negotiation: art. L.218-4-2 CPI, from loi n° 2026-1086, in
force since 28 November 2026.

- Change nothing about that Outlet: no hidden images, no removal.
- Send the holding reply (template C) and **escalate to a lawyer**
  before any other answer.
- A photographer's or an agency's own claim on one image stays
  honored during the negotiation: withdraw that URL (step 2). That is
  the author's right, not a reduction aimed at the Outlet.
- An Outlet that both negotiates and refuses image display: lawyer
  first, no change.

Anything beyond images (headlines, links, the Outlet's presence in the
Edition) is outside this runbook: escalate to a lawyer.

## 1. Acknowledge and identify (same day)

1. Reply the same day: template A or B, acknowledgment variant.
2. Identify **who** asks (photographer, agency, Outlet) and **what**:
   one image, a few images, or all of an Outlet's images.
3. Find each image's **exact URL**, byte for byte as the feed gave it:
   - from the Prisme page the requester names: the image's address
     (right click › copy image address), or the Story's data
     `https://leprisme.info/<day>/<slug>.json`, field
     `articles[].imageUrl`;
   - from a fragment of the URL or a photo id, every variant in the
     archive: `rg -o --no-filename '"imageUrl": "[^"]*<fragment>[^"]*"' data/stories | sort -u`.
   A photo served under several URLs (sizes, query strings) needs each
   one listed: the rule matches exact URLs only.

## 2. Withdraw one image (or a few)

In `packages/domain/src/outlets.ts`, add the URL to the Outlet's
`imagePolicy.withdrawn`:

```ts
imagePolicy: {
  display: 'shown',
  withdrawn: ['https://img.example.fr/2026/12/14/photo.jpg'],
},
```

## 3. Hide all of an Outlet's images

When the Outlet itself refuses (and is not negotiating, step 0), flip
its switch. Keep any withdrawn URLs: they still apply if the images
are shown again.

```ts
imagePolicy: { display: 'hidden', withdrawn: [] },
```

Its headlines and links stay in the Edition. Images keep being
collected, so flipping back to `shown` restores them at once.

## 4. Ship

1. `pnpm test` (the config tests check that withdrawn URLs are
   absolute https URLs, unique per Outlet) and `pnpm typecheck`.
2. Commit, for example
   `fix(domain): withdraw a Le Monde image at the author's request` or
   `fix(domain): hide Le Monde's images at the Outlet's request`.
   The repository is public: no names, emails or correspondence in the
   commit or the PR.
3. Merge to `main`.
4. **Trigger the edition workflow**: `gh workflow run edition.yml`, or
   wait for the hourly run. The merge alone redeploys the site from the
   committed `data/`, whose `outlets.json` still holds the old policy;
   the edition run rewrites it from the config, then builds and deploys.
5. **Check the site** once the run is green and the 10-minute Pages
   cache has passed:
   - `curl -s https://leprisme.info/outlets.json | jq '.[] | select(.id == "<outlet-id>") | .imagePolicy'`
     shows the new policy;
   - `curl -s https://leprisme.info/<day>/<slug>/ | grep -c '<image URL>'`
     prints `0`;
   - the Story page shows the next image, or the placeholder mark.
6. **Check the app**: pull to refresh on the home screen, then open the
   Story. The image is gone, the Article row shows the placeholder mark.
   App builds older than ADR-0046's withdrawal section ignore the
   policy.
7. Confirm to the requester: template A or B.

## What stays: the record

Withdrawal is a display rule. The URL stays in the published data
records, unchanged: `edition.json`, each Story's
`/<day>/<slug>.json` and `outlets.json`, which lists it as withdrawn.
No page, card or script carries it. If a requester points at the JSON:
these files are the archive's record, they display nothing, and Prisme
never hosted the image. If they demand that the URL be erased from the
record too, **escalate to a lawyer**: never strip the files by hand.

## Image permission

Each Outlet's `imagePermission` in `packages/domain/src/outlets.ts`
records where its request stands. It is internal: never published, not
on the site, not in `outlets.json`, not in the app. It does not decide
what shows: an Outlet never asked keeps its images. It only has to
agree with the image policy, and the config tests make sure it does.

```ts
imagePermission: { status: 'requested', date: '2026-12-15' },
// optional short reference, never the exchange itself:
imagePermission: {
  status: 'granted',
  date: '2027-01-20',
  note: 'accord écrit archivé, réf. bfmtv-2027-01-20',
},
```

| Status        | Means                                       | Dated | Images                |
| ------------- | ------------------------------------------- | ----- | --------------------- |
| `not-asked`   | No request sent (every Outlet starts here)  | no    | as the policy says    |
| `requested`   | Request sent, no answer yet                 | yes   | as the policy says    |
| `negotiating` | The Outlet answers and talks terms or money | yes   | **never hidden**      |
| `granted`     | Written authorization received              | yes   | shown                 |
| `refused`     | The Outlet says no                          | yes   | **must be `hidden`**  |

The date is the day of the **latest** status (ISO, `YYYY-MM-DD`). The
note is one short line pointing to the archive (see below): no name, no
email, no quote.

**Moving a status is a config commit** (`chore(domain)` for a status
alone), with `pnpm test` green. Two moves have a second
half:

- **`refused`**: in the same commit, hide the Outlet's images (step 3
  above), then ship (step 4) and answer with reply B. `pnpm test` fails
  if the status says `refused` and the images still show.
- **`negotiating`**: do not hide anything and **escalate to a lawyer**
  (step 0). `pnpm test` fails if the images are hidden while the status
  says `negotiating`. A photographer's own claim on a single URL stays
  honored (step 2).

`pnpm verify` prints every Outlet's status (and its date) next to its
feed image presence, to follow the outreach from one place. It reads the
config: no extra request.

### Archive the correspondence outside the repository

The repository is public. Keep every request, reply, letter and
**written authorization** in a private archive outside it (the editor's
own backed-up storage), one folder per Outlet id, files prefixed with
their ISO date (`bfmtv/2026-12-15-demande.eml`). The config's `note`
only names the folder and the file.

**Apple guideline 5.2.2** requires that the authorization to display
third-party content be provided upon request. When App Review asks,
produce from the archive, for each Outlet whose images the app shows:
the written authorization if it is `granted`, or the request and the
state of the exchange otherwise, together with the legal basis (images
are hotlinked from the Outlet's own server, credited and linked to its
article, never copied: ADR-0046). Do not send the repository's config:
statuses are not for publication.

### Outreach order

Request permission in this order. It follows the number of distinct
images Prisme shows per Outlet (archive of 14 December 2026), with the
public-service groups first, the likeliest to agree early, and one
request for the whole Le Monde group.

| #   | Request to                                                       | Distinct images        |
| --- | ---------------------------------------------------------------- | ---------------------- |
| 1   | France Télévisions: franceinfo                                   | 1 755                  |
| 2   | France Médias Monde: France 24, RFI                              | 1 149 (France 24)      |
| 3   | BFMTV                                                            | 2 834                  |
| 4   | Le Figaro                                                        | 2 450                  |
| 5   | Groupe Le Monde, **one request**: Le Monde, Le HuffPost, L'Obs, Courrier international | 1 616 (Le Monde) |
| 6   | TF1 Info                                                         | 1 381                  |
| 7   | Ouest-France                                                     | 1 311                  |
| 8   | 20 Minutes                                                       | 1 108                  |
| 9   | Europe 1                                                         | 1 094                  |

Then the other Outlets, by image volume. Recount the distinct images
per Outlet in the archive:

```sh
jq -r '.articles[] | select(.imageUrl) | [.outletId, .imageUrl] | @tsv' data/stories/*.json | sort -u | cut -f1 | uniq -c | sort -rn
```

Per Outlet: send template D, set `requested` with the day's date, and
archive the sent message. The group request covers all four Outlets:
set each one's status in the same commit. When the answer arrives, move
the status, archive it, and follow the two « second half » rules above.
An answer that asks for money or terms is a negotiation: reply C, no
display change, lawyer.

## Replies

Plain French, calm, no exclamation marks (docs/brand.md). Fill the
brackets; send from the editor's contact.

### A. To a photographer or an agency

Acknowledgment, the same day:

> Bonjour,
>
> Votre message est bien reçu. La photo que vous signalez sera retirée
> de Prisme, sur le site et dans l'application, sous 48 heures. Je vous
> le confirmerai par retour de message.
>
> Bien cordialement,
> Arnaud de Surirey, directeur de la publication de Prisme

Confirmation:

> Objet : Retrait de votre photo sur Prisme
>
> Bonjour,
>
> La photo que vous nous avez signalée ([adresse de l'image ou de la
> page Prisme]) n'est plus affichée sur Prisme, ni sur le site ni dans
> l'application, depuis le [date] à [heure].
>
> Pour mémoire, Prisme n'a jamais hébergé cette image : elle
> s'affichait depuis le serveur de [média], qui la publie avec son
> article, accompagnée d'un crédit et d'un lien vers cet article.
> Prisme n'en a fait aucune copie.
>
> Si la même photo apparaît à une autre adresse, ou si d'autres images
> sont concernées, indiquez-les-moi : je les retirerai dans les mêmes
> délais.
>
> Bien cordialement,
> Arnaud de Surirey, directeur de la publication de Prisme

### B. To an Outlet refusing image display

Acknowledgment, the same day:

> Bonjour,
>
> Votre message est bien reçu. Les images de [média] seront retirées de
> Prisme, sur le site et dans l'application, sous 48 heures. Je vous le
> confirmerai par retour de message.
>
> Bien cordialement,
> Arnaud de Surirey, directeur de la publication de Prisme

Confirmation:

> Objet : Images de [média] sur Prisme
>
> Bonjour,
>
> Conformément à votre demande, les images de [média] ne sont plus
> affichées sur Prisme, ni sur le site ni dans l'application, depuis le
> [date] à [heure].
>
> Les titres de vos articles restent présents dans les sujets où [média]
> les a publiés, avec un lien qui renvoie le lecteur vers votre site.
>
> Si vous revenez sur cette décision, il suffit de me l'écrire : vos
> images s'afficheront de nouveau, depuis vos serveurs et avec leurs
> crédits.
>
> Bien cordialement,
> Arnaud de Surirey, directeur de la publication de Prisme

### C. Holding reply to a negotiation request

Send only this, change nothing, and escalate to a lawyer (step 0):

> Bonjour,
>
> Votre message est bien reçu. Je reviens vers vous d'ici le [date].
>
> Bien cordialement,
> Arnaud de Surirey, directeur de la publication de Prisme

### D. Permission request to an Outlet

Send from the editor's contact, to the Outlet's legal or partnerships
contact (a press-rights address if it has one). For the Le Monde group,
name the four Outlets in the first sentence and send one message. Fill
the brackets. Archive the sent message (see « Archive the
correspondence »).

> Objet : Demande d'autorisation, images de [média] sur Prisme
>
> Bonjour,
>
> Je suis Arnaud de Surirey, directeur de la publication de Prisme
> (https://leprisme.info), un site et une application qui montrent
> comment la presse française couvre chaque sujet de l'actualité,
> média par média. Prisme est un projet personnel, sans but commercial.
>
> Prisme affiche, pour chaque article de [média] qu'il présente, son
> titre et la vignette de l'image publiée dans votre flux RSS. Cette
> image :
>
> - est chargée directement depuis vos serveurs : Prisme n'en fait
>   aucune copie, ne la stocke pas et ne la redimensionne pas ;
> - est accompagnée de son crédit tel que votre flux le donne, avec la
>   mention de [média] ;
> - renvoie, d'un clic, vers l'article sur votre site ;
> - est retirée sous 48 heures à votre demande, pour une image ou pour
>   toutes.
>
> Je vous demande votre autorisation écrite d'afficher ainsi les images
> de [média] sur Prisme. Elle me servira aussi à répondre à Apple, dont
> les règles de l'App Store exigent que l'autorisation d'afficher des
> contenus tiers puisse être produite sur demande.
>
> Sans réponse de votre part, rien ne change. Si vous préférez que les
> images de [média] ne s'affichent plus, un mot suffit : je les retire
> dans les 48 heures.
>
> Je reste à votre disposition pour en parler.
>
> Bien cordialement,
> Arnaud de Surirey, directeur de la publication de Prisme
