# Runbook: withdrawing Outlet images

For the editor (directeur de la publication), when a photographer, an
agency or an Outlet objects to an image Prisme displays. Why it works
this way: ADR-0046, section « Withdrawal ». Vocabulary: **Withdrawn
image** in GLOSSARY.md.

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
