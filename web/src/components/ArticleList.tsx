import {
  type Article,
  type DisplayableImage,
  displayableImage,
  groupArticlesByOutlet,
  type Outlet,
} from '@prisme/domain';
import { Fragment, useId, useState } from 'react';
import ArticleRow from './ArticleRow';
import PaywallBadge from './PaywallBadge';
import StoryImage from './StoryImage';

/**
 * The Story page’s Article list, one flat list in recency order (newest
 * first, ties by id): every Article is a row — except that an Outlet’s
 * articles after its freshest one are prerendered into the HTML but hidden
 * behind a disclosure row placed right after that Outlet’s head row (the
 * skills.sh "+N more from …" pattern; indexable without JavaScript). The
 * Leaning dot travels on each row — see ArticleRow. The grouping is the
 * Prism's rule, groupArticlesByOutlet in @prisme/domain, shared with the app.
 *
 * The toggle is a plain disclosure row: muted text — the follow-up count
 * plus the Outlet’s name — with a chevron that flips when open, and no
 * hover surface at all. Revealing the follow-ups fades and slides them in
 * (@starting-style, no JS timing).
 */
/** An Article as the list renders it: the image rule's answer in place of
 *  the raw feed image URL. */
export type ListedArticle = Omit<Article, 'imageUrl'> & {
  image?: DisplayableImage;
};

/** What the list shows of an Outlet: no image policy. */
export type ListedOutlet = Pick<Outlet, 'id' | 'name' | 'leaning' | 'paywall'>;

/**
 * The list's props, image rule applied (displayableImage). They are the
 * island's props, serialized into the page's HTML for hydration, so they
 * carry only what the rows display: no Withdrawn image's URL, no hidden or
 * unknown Outlet's image, and no image policy (ADR-0046) — a URL the rule
 * refuses never ships in the page, not even as data.
 */
export function articleListProps(
  articles: Article[],
  outlets: Outlet[],
): { articles: ListedArticle[]; outlets: ListedOutlet[] } {
  const byId = new Map(outlets.map((o) => [o.id, o]));
  return {
    articles: articles.map((article) => {
      const { imageUrl, ...listed } = article;
      const image = displayableImage(article, byId.get(article.outletId));
      return image == null ? listed : { ...listed, image };
    }),
    outlets: outlets.map(({ id, name, leaning, paywall }) => ({
      id,
      name,
      leaning,
      paywall,
    })),
  };
}

export default function ArticleList({
  articles,
  outlets,
}: {
  articles: ListedArticle[];
  outlets: ListedOutlet[];
}) {
  const byId = new Map(outlets.map((o) => [o.id, o]));
  return (
    <ul>
      {groupArticlesByOutlet(articles).map(({ article, followUps }) => (
        <Fragment key={article.id}>
          <Row article={article} byId={byId} />
          {followUps.length > 0 && (
            <OutletGroup followUps={followUps} byId={byId} />
          )}
        </Fragment>
      ))}
    </ul>
  );
}

/** One Outlet’s hidden follow-ups, revealed by their own disclosure row. */
function OutletGroup({
  followUps,
  byId,
}: {
  followUps: ListedArticle[];
  byId: Map<string, ListedOutlet>;
}) {
  const [open, setOpen] = useState(false);
  const group = useId();
  const outletName =
    byId.get(followUps[0].outletId)?.name ?? followUps[0].outletId;
  const rowIds = followUps.map((a) => `${group}-${a.id}`);
  return (
    <>
      <li className="-mx-5">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={rowIds.join(' ')}
          onClick={() => setOpen(!open)}
          className="flex w-full cursor-pointer items-center gap-1.5 px-5 py-2.5 text-left text-[13px] text-muted"
        >
          <span>
            {open
              ? `Replier ${outletName}`
              : `+${followUps.length} autre${followUps.length > 1 ? 's' : ''} de ${outletName}`}
          </span>
          <svg
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className={`size-3 shrink-0 transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
          >
            <path
              d="M3.5 6 8 10.5 12.5 6"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </li>
      {followUps.map((article, i) => (
        <Row
          key={article.id}
          article={article}
          byId={byId}
          rowId={rowIds[i]}
          hidden={!open}
          reveal
        />
      ))}
    </>
  );
}

function Row({
  article,
  byId,
  hidden = false,
  reveal = false,
  rowId,
}: {
  article: ListedArticle;
  byId: Map<string, ListedOutlet>;
  hidden?: boolean;
  /** Opt the row into the reveal animation (follow-ups only). */
  reveal?: boolean;
  /** The row's DOM id, target of its group's disclosure (aria-controls). */
  rowId?: string;
}) {
  const outlet = byId.get(article.outletId);
  const headline = article.headline;
  return (
    <li
      id={rowId}
      hidden={hidden}
      className={reveal ? 'reveal -mx-5' : '-mx-5'}
    >
      {/* noopener, never noreferrer: the browser's default policy sends
          the site's origin, so Outlets see Prisme's referrals (#242). */}
      <a
        href={article.url}
        rel="noopener"
        target="_blank"
        className="group/article flex items-start gap-3 rounded-2xl px-5 py-5"
      >
        <ArticleRow article={article} headline={headline} outlet={outlet} />
        <div className="relative shrink-0 self-start">
          <StoryImage
            image={article.image}
            className="h-18 w-32 rounded-2xl [corner-shape:squircle]"
            sizes="128px"
          />
          {outlet && <PaywallBadge paywall={outlet.paywall} variant="chip" />}
        </div>
      </a>
    </li>
  );
}
