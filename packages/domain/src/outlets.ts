import type { ImagePolicy, Outlet } from './index.ts';

/**
 * The sourced Outlet config (issue #2): the source of truth for the pipeline
 * and for /pourquoi-ce-classement. Research, source quotes and the method live
 * in `docs/research/outlet-leanings.md`; this module is the typed encoding of
 * it, and `outlets.test.ts` enforces the evidence rules.
 *
 * Leaning is per Outlet, set by hand, backed by cited sources (ADR-0001).
 * Field names are English; publishable values (takeaways, notes, evidence) are
 * French, as shown on the site. Quotes from sources stay citation-length:
 * the site never republishes Outlet text (ADR-0003).
 *
 * Placement rule (issue #46): FrIdéo's seven bands map onto Prisme's five
 * Leaning bands — `far-left`/`left` → gauche, `center-left` → centre-gauche,
 * `center` → centre, `center-right` → centre-droite, `right`/`far-right` →
 * droite. Outlets not covered by FrIdéo are placed from the other sources,
 * with the disagreement written down. Coverage and Summaries group the five
 * bands into three buckets (centre-gauche → gauche, centre-droite → droite)
 * — see `CoverageGroup` in coverage.ts.
 */

/** One cited public source behind an Outlet's Leaning. */
export interface LeaningSource {
  /** Title as published. */
  title: string;
  /** Author or organisation. */
  author: string;
  /** Publication date (ISO date, year, or empty string when unknown). */
  date: string;
  url: string;
  /** One-line takeaway in French, publishable on the site. */
  takeaway: string;
}

/** Why the Outlet is in the Edition: audience evidence, or editorial significance. */
export interface Readership {
  /** ACPM rank/figure, monthly visits, subscriber count… in French, publishable. */
  evidence: string;
  /** Where the figure comes from. */
  url?: string;
}

/**
 * The Reach of one Outlet (GLOSSARY): the raw, sourced figure the Exposure
 * indicator weights. Every figure is monthly web visits — ACPM-certified where
 * the Outlet is certified, otherwise a flagged estimate; the unit is declared
 * so the comparability rule stays checkable. Figures come exclusively from
 * the research docs: `docs/research/outlet-leanings.md` (ACPM rows) and
 * `docs/research/reach-figures-issue85.md` (the five estimates, flagged).
 */
export interface Reach {
  /** The figure as the source publishes it, always > 0. */
  value: number;
  /** What is counted — the Edition's Outlets are all measured in web visits. */
  unit: 'visits';
  /** Who measured it: 'ACPM' when certified, otherwise the estimator. */
  source: string;
  /** Period covered: ISO month ('2026-08'), half-year ('2026-S1') or year ('2026'). */
  asOf: string;
  /** True when the figure is a third-party estimate rather than ACPM-certified. */
  estimated?: boolean;
}

/** Which role a feed plays for the Front page (see GLOSSARY.md). */
export type FeedKind = 'une' | 'latest';

/** One feed's verified state, checked with a normal browser User-Agent. */
export interface FeedCheck {
  kind: FeedKind;
  url: string;
  /** ISO date of the verification. */
  checkedAt: string;
  /** HTTP status, 0 when the fetch itself failed. */
  status: number;
  /** Items in the feed at check time. */
  items: number;
  /** Time covered by the feed's items (empty when the feed carries no dates). */
  covers: string;
  /** Whether items carry feed images (hotlinked, never stored — ADR-0003). */
  images: 'none' | 'some' | 'all';
  /** Recorded quirks: missing dates, firehose feeds, duplicate content… */
  note?: string;
}

/** Whether the Outlet reserves text and data mining (EU DSM art. 4). */
export interface TdmReservation {
  /**
   * True when `/.well-known/tdmrep.json` publishes a reservation, false when the
   * Outlet publishes none, null when the probe itself is blocked (undetermined).
   */
  reserved: boolean | null;
  /** ISO date of the check. */
  checkedAt: string;
  /** What was actually observed (blocked probe, reservation policy…). */
  note?: string;
}

/** Where an Outlet's permission to display its images stands (ADR-0046). */
export type ImagePermissionStatus =
  | 'not-asked'
  | 'requested'
  | 'negotiating'
  | 'granted'
  | 'refused';

/**
 * An Outlet's **Image permission** (GLOSSARY, ADR-0046, issue #245): the
 * editor's record of where the request stands, kept for Apple's guideline
 * 5.2.2 (authorization "provided upon request"). Internal on purpose:
 * `publicOutlets()` never carries it, so neither the site nor the app
 * artifact publishes a negotiation. The config tests tie it to the image
 * policy: a refusal hides the Outlet's images, a negotiation must not.
 */
export interface ImagePermission {
  status: ImagePermissionStatus;
  /** ISO date (YYYY-MM-DD) of the latest status. Required for every status
   * but `not-asked` (enforced by tests). */
  date?: string;
  /** A short reference to the private correspondence (« échange du 12/01
   * avec la direction juridique »). Never the correspondence itself: that
   * is archived outside the repository (docs/runbooks/outlet-images.md). */
  note?: string;
}

export interface OutletConfig extends Outlet {
  // `site` (the Outlet website) is inherited from Outlet; it is what the TDM
  // probe and the site's outlet links use.
  /** At least two independent, citable sources (enforced by tests). */
  leaningSources: LeaningSource[];
  /** Why this Leaning, including where sources disagree. Publishable French. */
  leaningNote: string;
  readership: Readership;
  /** One raw, sourced reach figure (issue #87): the unit is declared so the
   * comparability rule stays checkable. */
  reach: Reach;
  /** Verification evidence for each declared feed. */
  feedChecks: FeedCheck[];
  /** Informational only — the collector reads RSS headlines and teasers (ADR-0003). */
  tdm: TdmReservation;
  /** Withdrawing an image or hiding the Outlet's images is a one-line edit
   * here: docs/runbooks/outlet-images.md. Withdrawn URLs are exact absolute
   * https URLs, unique per Outlet (enforced by tests). */
  imagePolicy: ImagePolicy;
  /** Internal, never published (publicOutlets drops it): where the Outlet's
   * image permission stands. All Outlets start `not-asked`. */
  imagePermission: ImagePermission;
}

/** An Outlet kept out of the Edition, with the reason and the date checked. */
export interface ExcludedOutlet {
  id: string;
  name: string;
  /** Why it is out, in French, publishable. */
  reason: string;
  /** The same reason for the reader: plain French, no jargon, no anglicisms. */
  publicReason: string;
  /** ISO date the reason was verified. */
  checkedAt: string;
}

/** Everything re-verified the same day (feed checks and TDM probes).
 *  Also the « Mis à jour le » date of the classement page (web): the page
 *  renders this config, so its freshness is exactly this verification day —
 *  one fact, one home. */
export const OUTLETS_CHECKED_AT = '2026-11-06';

/** The Outlets of the Edition, grouped by Leaning. The perimeter is open (issue #10). */
export const outlets: OutletConfig[] = [
  // ——— Gauche ———

  {
    id: 'lobs',
    name: "L'Obs",
    leaning: 'gauche',
    paywall: 'partial',
    site: 'https://www.nouvelobs.com',
    feeds: { latest: 'https://www.nouvelobs.com/a-la-une/rss.xml' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Le Nouvel Obs ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/le-nouvel-obs',
        takeaway:
          'Score de −0,89 (marge de −1,54 à −0,24), dans la zone « gauche » : le classement à gauche est net. 5 familles d’indices sur 9.',
      },
      {
        title: 'Le Nouvel Obs (article encyclopédique)',
        author: 'Wikipédia (avec les ouvrages et articles cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Le_Nouvel_Obs',
        takeaway:
          "« Historiquement situé à gauche et d'inspiration mendésiste puis sociale-démocrate, le titre revendique depuis 2020 une ligne de gauche progressiste ».",
      },
    ],
    leaningNote:
      'Classé à gauche. FrIdéo le place nettement dans la zone « gauche », et le magazine revendique lui-même une ligne « de gauche progressiste ». Les sources concordent.',
    readership: {
      evidence:
        'ACPM, presse magazine 2025-2026 : 38e rang, 162 242 exemplaires payés en France ; Nouvelobs.com : 46e rang des sites, 10,5 millions de visites (août 2026).',
      url: 'https://www.acpm.fr/classements/pmag',
    },
    reach: {
      value: 10500000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.nouvelobs.com/a-la-une/rss.xml',
        checkedAt: '2026-12-23',
        status: 200,
        items: 288,
        covers: '',
        images: 'some',
        note: 'Remplace /rss.xml (404 en CI depuis 2026-12-02). Ouvert dans un navigateur le 2026-12-23 ; 288 articles relevés par un tiers le 2026-12-04. Durée couverte non mesurée, images reprises du relevé de /rss.xml : à compléter au prochain pnpm verify. « latest » malgré son nom : rien ne montre qu’il reflète la une.',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'huffpost',
    name: 'Le HuffPost',
    leaning: 'gauche',
    paywall: 'none',
    site: 'https://www.huffingtonpost.fr',
    feeds: { latest: 'https://www.huffingtonpost.fr/rss/all_headline.xml' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Le HuffPost ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/le-huffpost',
        takeaway:
          'Score de −1,00 (marge de −1,81 à −0,18), dans la zone « gauche ». Marge large : seules 4 familles d’indices sur 9 couvrent ce média.',
      },
      {
        title: 'Le HuffPost (article encyclopédique)',
        author: 'Wikipédia (avec les sources citées en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Le_HuffPost',
        takeaway:
          'La ligne éditoriale du HuffPost est « généralement classée à gauche », mais l’article renvoie surtout à l’édition américaine et à ses contributeurs (2011-2012).',
      },
    ],
    leaningNote:
      'Classé à gauche. Les deux sources vont dans ce sens, avec deux réserves : FrIdéo ne dispose que de 4 familles d’indices sur 9, d’où une marge d’incertitude large, et l’article de Wikipédia parle surtout de l’édition américaine du HuffPost.',
    readership: {
      evidence:
        'ACPM, sites web grand public : 33e rang, 17,9 millions de visites en août 2026 (Huffingtonpost.fr).',
      url: 'https://www.acpm.fr/classements/united-web-sites-gp',
    },
    reach: {
      value: 17900000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.huffingtonpost.fr/rss/all_headline.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 20,
        covers: '~8 h',
        images: 'all',
        note: 'Unique flux RSS : tous les titres en continu, sans sélection « à la une ».',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'liberation',
    name: 'Libération',
    leaning: 'gauche',
    paywall: 'partial',
    site: 'https://www.liberation.fr',
    feeds: {
      latest: 'https://www.liberation.fr/arc/outboundfeeds/rss/?outputType=xml',
    },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Libération ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/liberation',
        takeaway:
          'Score de −1,08 (marge de −1,60 à −0,56), dans la zone « gauche », 4e sur 30 en partant de la gauche : le classement à gauche est net. 7 familles d’indices sur 9.',
      },
      {
        title: 'Libération, journal (article encyclopédique)',
        author: 'Wikipédia (avec les ouvrages et articles cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Lib%C3%A9ration_(journal)',
        takeaway:
          '« On est le journal de toutes les gauches. Avec un clivage au sein de la rédaction : les plus jeunes sont plutôt LFI, les anciens sont sociaux-démocrates » (Alexandra Schwartzbrod, directrice adjointe de la rédaction, 2023). Serge July : « Sa sensibilité est de gauche » (2019).',
      },
      {
        title: 'Libération (Paris) – Bias and Credibility',
        author: 'Media Bias/Fact Check',
        date: '2026',
        url: 'https://mediabiasfactcheck.com/liberation-paris-bias/',
        takeaway:
          'Classé « Left-Center » (centre gauche), d’après le choix des sujets et des positions éditoriales qui penchent modérément à gauche. Fiabilité factuelle jugée « High » (élevée).',
      },
      {
        title: 'Libération : orientation politique, propriétaire et fiabilité',
        author: 'Lucide',
        date: '2026',
        url: 'https://lucideinfo.fr/medias/liberation',
        takeaway:
          'Repère éditorial « Centre-gauche », fondé sur la ligne éditoriale observée. Avec Media Bias/Fact Check, l’une des deux sources qui le placent au centre gauche plutôt qu’à gauche.',
      },
    ],
    leaningNote:
      'Classé à gauche. FrIdéo le place nettement dans la zone « gauche », et la rédaction se présente elle-même comme « le journal de toutes les gauches ». Deux sources le situent plutôt au centre gauche : Media Bias/Fact Check (« Left-Center ») et Lucide. FrIdéo, qui intègre ces notations parmi d’autres indices, le maintient à gauche. Quant à Acrimed, il critique le journal depuis la gauche (« quotidien de Rothschild », célébration du néolibéralisme), ce qui ne remet pas en cause ce classement.',
    readership: {
      evidence:
        'ACPM, presse quotidienne nationale 2025-2026 : 5e rang, 119 943 exemplaires payés en France ; Liberation.fr : 35e rang des sites, 15,9 millions de visites (août 2026).',
      url: 'https://www.acpm.fr/classements/pqn',
    },
    reach: {
      value: 15900000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.liberation.fr/arc/outboundfeeds/rss/?outputType=xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 50,
        covers: '~7 h',
        images: 'none',
        note: "Flux officiel de syndication de la plateforme Arc XP, servi sur le domaine de Libération : les flux /rss/ historiques restent bloqués par DataDome (403, vérifié le 2026-10-10, issue #11). 50 articles au plus, fenêtre d'environ 7 h, aucune image.",
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404, la page répond depuis le serveur de Libération malgré DataDome).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'mediapart',
    name: 'Mediapart',
    leaning: 'gauche',
    paywall: 'full',
    site: 'https://www.mediapart.fr',
    feeds: { latest: 'https://www.mediapart.fr/articles/feed' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Mediapart ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/mediapart',
        takeaway:
          'Score de −1,63 (marge de −2,19 à −1,08), dans la zone « extrême gauche », sur 7 familles d’indices : l’un des médias les plus à gauche du panel.',
      },
      {
        title: 'Mediapart (article encyclopédique)',
        author: 'Wikipédia (avec les articles et ouvrages cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Mediapart',
        takeaway:
          "« Le site […] a une ligne éditoriale orientée à gauche » ; Mediapart se présente comme un journal d'enquêtes indépendant.",
      },
    ],
    leaningNote:
      'Classé à gauche. FrIdéo le place dans la zone « extrême gauche » ; Prisme n’ayant pas de catégorie extrême gauche, il est rattaché à la gauche. Wikipédia décrit lui aussi une ligne « orientée à gauche ».',
    readership: {
      evidence:
        '257 383 abonnés individuels et collectifs au 31 décembre 2025 (+10 % en un an). Pas de diffusion papier certifiée par l’ACPM : Mediapart est un journal uniquement en ligne, financé par ses abonnés.',
      url: 'https://infographics.mediapart.fr/custom-pages/assets/documents/rapport-activite-2025/Mediapart_2025_en_chiffres.pdf',
    },
    reach: {
      value: 5500000,
      unit: 'visits',
      source: 'Semrush',
      asOf: '2026-08',
      estimated: true,
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.mediapart.fr/articles/feed',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 10,
        covers: '~6 h',
        images: 'all',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'blast',
    name: 'Blast',
    leaning: 'gauche',
    paywall: 'none',
    site: 'https://www.blast-info.fr',
    feeds: { latest: 'https://api.blast-info.fr/rss_articles.xml' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Blast ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/blast',
        takeaway:
          'Score de −1,65 (marge de −2,39 à −0,91), dans la zone « extrême gauche », 2e sur 30 en partant de la gauche. Seules 4 familles d’indices sur 9 le couvrent directement : une part importante du score vient de la tradition fondatrice du média plutôt que de mesures directes.',
      },
      {
        title: 'Blast (média) (article encyclopédique)',
        author: 'Wikipédia (avec les articles de presse cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Blast_(m%C3%A9dia)',
        takeaway:
          '« Classé à gauche, il combine une plateforme d’information généraliste et une web TV » ; « une ligne éditoriale qui se veut orientée à gauche ». En juin 2024, le média appelle à faire « front commun » contre l’extrême droite.',
      },
    ],
    leaningNote:
      'Classé à gauche. FrIdéo le place dans la zone « extrême gauche », rattachée à la gauche chez Prisme, et Wikipédia le dit simplement « classé à gauche ». Réserve : FrIdéo ne dispose que de 4 familles d’indices sur 9 pour Blast, et sa marge d’incertitude recouvre celle de Mediapart, son plus proche voisin sur l’échelle.',
    readership: {
      evidence:
        'Pas de certification ACPM. 33 625 abonnés payants, plus de 7 000 sociétaires, environ 4 M€ de chiffre d’affaires et plus de 40 salariés à temps plein, selon les chiffres déclarés sous serment par Denis Robert devant le Sénat (14 avril 2026). Environ 360 000 visites par mois selon Semrush (août 2026). Chiffres déclarés par le média lui-même : aucun n’est certifié par un tiers.',
      url: 'https://www.senat.fr/compte-rendu-commissions/20260413/cult.html',
    },
    reach: {
      value: 360000,
      unit: 'visits',
      source: 'Semrush',
      asOf: '2026-08',
      estimated: true,
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://api.blast-info.fr/rss_articles.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 100,
        covers: '~2 mois',
        images: 'all',
        note: 'Le site est une SPA sans flux référencé dans son HTML : les flux sont servis sur le sous-domaine api.blast-info.fr. Flux « émissions » distinct, non retenu. Contribution 24 h : ~2 articles.',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Robots.txt entièrement ouvert, pas de tdmrep.json, aucun en-tête tdm-reservation.',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'humanite',
    name: "L'Humanité",
    leaning: 'gauche',
    paywall: 'none',
    site: 'https://www.humanite.fr',
    feeds: { latest: 'https://www.humanite.fr/feed' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe L'Humanité ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/l-humanite',
        takeaway:
          'Score de −2,41 (marge de −3,06 à −1,76) : le plus à gauche des 30 médias du panel, sur 5 familles d’indices.',
      },
      {
        title: "L'Humanité (article encyclopédique)",
        author: 'Wikipédia (avec les travaux historiques cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/L%27Humanit%C3%A9',
        takeaway:
          "Fondé en 1904 par Jean Jaurès, le quotidien est l'« organe central du Parti communiste français » : sa ligne éditoriale suit la ligne du parti.",
      },
    ],
    leaningNote:
      'Classé à gauche. Le journal assume son lien historique avec le PCF, et FrIdéo le place à l’extrémité gauche de son échelle, dans la zone « extrême gauche », rattachée à la gauche chez Prisme.',
    readership: {
      evidence:
        'ACPM, quotidiens nationaux 2025-2026 : 7e rang, 40 996 exemplaires payés en France ; Humanite.fr : 91e rang des sites, 3,3 millions de visites (août 2026). Retenu pour sa place dans l’histoire de la presse (quotidien historique de la gauche communiste) plus que pour son audience.',
      url: 'https://www.acpm.fr/classements/pqn',
    },
    reach: {
      value: 3300000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.humanite.fr/feed',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 20,
        covers: '~6 h',
        images: 'all',
        note: 'Flux très fréquent (une vingtaine de publications toutes les 2-3 heures).',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'monde-diplomatique',
    name: 'Le Monde diplomatique',
    leaning: 'gauche',
    paywall: 'partial',
    site: 'https://www.monde-diplomatique.fr',
    feeds: { latest: 'https://www.monde-diplomatique.fr/rss/' },
    leaningSources: [
      {
        title: 'Le Monde diplomatique (article encyclopédique)',
        author: 'Wikipédia (avec les ouvrages et articles cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Le_Monde_diplomatique',
        takeaway:
          '« Le journal a une ligne éditoriale clairement marquée à gauche, critique du libéralisme économique et proche de certaines traditions intellectuelles de la gauche radicale » ; filiale à 51 % du Groupe Le Monde, le reste du capital détenu par les lecteurs (Amis du Monde diplomatique, 25 %) et la rédaction (association Günter Holzmann, 24 %).',
      },
      {
        title: 'Le Monde Diplomatique – Bias and Credibility',
        author: 'Media Bias/Fact Check',
        date: '2025',
        url: 'https://mediabiasfactcheck.com/le-monde-diplomatique-bias/',
        takeaway:
          'Classé « Left Biased » (à gauche), d’après le choix des sujets et une perspective éditoriale favorable à la gauche progressiste ; « strongly left-leaning bias » (nettement à gauche), critique des politiques néolibérales. Fiabilité factuelle jugée « High » (élevée).',
      },
      {
        title:
          'Le Monde Diplomatique : orientation politique, propriétaire et fiabilité',
        author: 'Lucide (observatoire de médias)',
        date: '2026',
        url: 'https://lucideinfo.fr/medias/le-monde-diplomatique',
        takeaway:
          'Repère éditorial « Centre-gauche » ; propriété : Fonds pour l’indépendance de la presse, groupe Le Monde. Seule source à le placer au centre gauche plutôt qu’à gauche.',
      },
      {
        title: '« Le Monde diplomatique », un journal non aligné',
        author: 'Benoît Bréville & Pierre Rimbert, Le Monde diplomatique',
        date: '2023',
        url: 'https://www.monde-diplomatique.fr/2023/11/BREVILLE/66269',
        takeaway:
          'La direction revendique le non-alignement : « Le Monde diplomatique fut fondé contre ce genre d’apartheid éditorial ». Une description du journal par lui-même, citée comme telle.',
      },
    ],
    leaningNote:
      'Classé à gauche. FrIdéo ne couvre pas ce mensuel : le classement repose sur les autres sources, qui vont dans le même sens. Wikipédia le dit « clairement marqué à gauche », Media Bias/Fact Check le classe « Left » (à gauche). Lucide, seule voix discordante, le place au centre gauche, comme Libération. Engagé mais sans attache partisane, le journal se situe « au confluent du journalisme, de l’université et du militantisme » (Nicolas Harvey) : rien ne justifie de le rapprocher de l’extrême gauche, où FrIdéo place Mediapart et Blast.',
    readership: {
      evidence:
        'ACPM, presse magazine 2025-2026 : 137 541 exemplaires payés en France (161 064 en diffusion totale) ; site web certifié par l’ACPM (monde-diplomatique.fr, mondediplo.com, mondediplo.net) : 478 865 visites et 1 004 965 pages vues (septembre 2026).',
      url: 'https://www.acpm.fr/les-membres/support/1922688432-1-1/le-monde-diplomatique',
    },
    reach: {
      value: 478865,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-09',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.monde-diplomatique.fr/rss/',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 20,
        covers: '~3 semaines',
        images: 'none',
        note: "Flux unique du site (SPIP), dates en dc:date sans pubDate (corrigé côté parseur) : le mensuel couvre ~3 semaines d'articles, ~3 publications dans les dernières 24 h au moment de la vérification. Chapôs partout (~700–1500 caractères), aucune image ; la fin du chapô liste des liens de tags, dont le collecteur retire le balisage (les étiquettes restent). Aucun anti-bot : le flux répond 200 même avec l'User-Agent de curl.",
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: "Pas de tdmrep.json (404), pas d'ai.txt.",
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  // ——— Centre gauche ———

  {
    id: 'le-monde',
    name: 'Le Monde',
    leaning: 'centre-gauche',
    paywall: 'partial',
    site: 'https://www.lemonde.fr',
    feeds: {
      une: 'https://www.lemonde.fr/rss/une.xml',
      latest: 'https://www.lemonde.fr/rss/en_continu.xml',
    },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Le Monde ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/le-monde',
        takeaway:
          'Score de −0,71 (marge de −1,23 à −0,18), dans la zone « centre gauche », sur 7 familles d’indices. Toute la marge reste à gauche du milieu de l’échelle.',
      },
      {
        title: 'Le Monde – Bias and Credibility',
        author: 'Media Bias/Fact Check',
        date: '2026',
        url: 'https://mediabiasfactcheck.com/le-monde/',
        takeaway:
          'Classé « Left-Center Bias » (centre gauche) par Media Bias/Fact Check.',
      },
      {
        title:
          'Le Monde (article encyclopédique, section « Positionnement politique »)',
        author: 'Wikipédia (avec les ouvrages cités en notes, dont Eveno 2001)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Le_Monde',
        takeaway:
          "Le Monde se veut indépendant des partis ; son histoire est décrite entre engagement à gauche (soutien à l'Union de la gauche dans les années 1970) et revendication d'ouverture à plusieurs courants.",
      },
      {
        title: 'Le Monde : orientation politique, propriétaire et fiabilité',
        author: 'Lucide (observatoire de médias)',
        date: '2026',
        url: 'https://lucideinfo.fr/medias/le-monde',
        takeaway:
          'Repère éditorial « Centre-gauche » ; propriétaires : Niel, Pigasse, Křetínský et le Fonds pour l’indépendance de la presse.',
      },
    ],
    leaningNote:
      'Classé au centre gauche. FrIdéo le place nettement dans cette zone et Media Bias/Fact Check le classe « Left-Center ». Le journal, lui, se dit indépendant des partis, et plusieurs descriptions le tiennent pour centriste.',
    readership: {
      evidence:
        'Premier quotidien national : 564 586 exemplaires payés en France (ACPM 2025-2026) ; LeMonde.fr : 7e rang des sites, 95,5 millions de visites (août 2026).',
      url: 'https://www.acpm.fr/classements/pqn',
    },
    reach: {
      value: 95500000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'une',
        url: 'https://www.lemonde.fr/rss/une.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 16,
        covers: '~6 h',
        images: 'all',
      },
      {
        kind: 'latest',
        url: 'https://www.lemonde.fr/rss/en_continu.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 60,
        covers: '~26 h',
        images: 'all',
      },
    ],
    tdm: {
      reserved: null,
      checkedAt: OUTLETS_CHECKED_AT,
      note: "Indéterminé : lemonde.fr/.well-known/tdmrep.json répond 402 « Accès restreint » ; aucune réservation n'a pu être lue.",
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'slate-fr',
    name: 'Slate.fr',
    leaning: 'centre-gauche',
    paywall: 'none',
    site: 'https://www.slate.fr',
    feeds: { latest: 'https://slate.fr/rss.xml' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Slate.fr ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/slate-fr',
        takeaway:
          'Score de −0,53 (marge de −1,27 à +0,21), dans la zone « centre gauche ». La marge englobe le milieu de l’échelle et seules 4 familles d’indices sur 9 couvrent ce média. L’analyse du vocabulaire donne −1,02.',
      },
      {
        title: 'Slate (article encyclopédique, édition française)',
        author: 'Wikipédia (avec les articles cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Slate.fr',
        takeaway:
          '« Le magazine, de centre-gauche » : lancé en 2009 par Colombani, Leser, Hufnagel, Le Boucher et Attali, Slate.fr reprend le concept, la gratuité et la présentation de l’édition américaine.',
      },
      {
        title: 'Slate.fr : jeune site, vieilles rengaines',
        author: 'Acrimed (Matthieu Vincent)',
        date: '2026',
        url: 'https://www.acrimed.org/Slate-fr-jeune-site-vieilles-rengaines',
        takeaway:
          '« Il se présente comme un site non partisan d’information. Or il est parfaitement partisan » : selon Acrimed, le commentaire y prime sur l’enquête, et l’opinion sur les faits.',
      },
    ],
    leaningNote:
      'Classé au centre gauche d’après FrIdéo, sans certitude : sa marge d’incertitude englobe le milieu de l’échelle, et seules 4 familles d’indices sur 9 le couvrent. Les autres sources divergent : Wikipédia le décrit comme un magazine « de centre-gauche », Acrimed le juge « parfaitement partisan » malgré son affichage non partisan. L’analyse de son vocabulaire (−1,02), l’indice le plus direct ici, suggère une écriture marquée mais pas militante.',
    readership: {
      evidence:
        'Pas de certification ACPM trouvée pour le site slate.fr. L’audience certifiée est celle de ses podcasts : le groupe Slate est le 1er groupe de podcasts classé par l’ACPM (2 395 428 téléchargements en France, septembre 2026). Faute de chiffres certifiés pour le site, c’est cette audience qui justifie sa présence.',
      url: 'https://www.acpm.fr/classements/podcast-groups',
    },
    reach: {
      value: 6026098,
      unit: 'visits',
      source: 'Hypestat (miroir Semrush)',
      asOf: '2026-03',
      estimated: true,
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://slate.fr/rss.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 22,
        covers: '~154 jours',
        images: 'all',
        note: 'Flux court mais pas rare : ~9 articles dans les dernières 24 h ; les anciens items restent dans le flux ~5 mois (154 jours couverts au total). Tous les champs sont entre CDATA. `slate.fr` redirige 301 vers `www.slate.fr` : même ressource.',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'franceinfo',
    name: 'franceinfo',
    leaning: 'centre-gauche',
    paywall: 'none',
    site: 'https://www.francetvinfo.fr',
    feeds: { latest: 'https://www.francetvinfo.fr/titres.rss' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Franceinfo ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/franceinfo',
        takeaway:
          'Score de −0,41 (marge de −0,93 à +0,11), dans la zone « centre gauche ». C’est le média le mieux couvert du panel (8 familles d’indices sur 9), mais la marge englobe le milieu de l’échelle : les données ne tranchent pas.',
      },
      {
        title: 'France Info (offre globale) (article encyclopédique)',
        author: 'Wikipédia',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/France_Info_(offre_globale)',
        takeaway:
          "France Info est l'offre d'information publique portée par France Télévisions et Radio France, dont les conventions imposent indépendance, exactitude et pluralisme.",
      },
    ],
    leaningNote:
      'Classé au centre gauche, sans certitude. Ce média de service public a pour mission une information pluraliste. FrIdéo le place au centre gauche, mais sa marge d’incertitude englobe le milieu de l’échelle : la zone n’est qu’indicative.',
    readership: {
      evidence:
        'ACPM, sites web grand public : 3e rang, 136,5 millions de visites en août 2026 (Franceinfo.fr).',
      url: 'https://www.acpm.fr/classements/united-web-sites-gp',
    },
    reach: {
      value: 136500000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.francetvinfo.fr/titres.rss',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 31,
        covers: '~16 h',
        images: 'all',
      },
    ],
    tdm: {
      reserved: true,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Réservation publiée (tdm-reservation: 1, tdm-policy sur franceinfo.fr).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: '20-minutes',
    name: '20 Minutes',
    leaning: 'centre-gauche',
    paywall: 'none',
    site: 'https://www.20minutes.fr',
    feeds: { une: 'https://www.20minutes.fr/feeds/rss-une.xml' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe 20 Minutes ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/20-minutes',
        takeaway:
          'Score de −0,31 (marge de −0,82 à +0,19), dans la zone « centre gauche ». La marge englobe le milieu de l’échelle : les données ne tranchent pas.',
      },
      {
        title: 'La charte de « 20 Minutes »',
        author: '20 Minutes',
        date: '2026',
        url: 'https://www.20minutes.fr/charte-20minutes',
        takeaway:
          "« L'indépendance et la neutralité politiques et religieuses sont dans les fondements même de la pratique éditoriale de 20 Minutes » (charte du média, actionnaires Sipa Ouest-France et Groupe Rossel).",
      },
      {
        title: '20 Minutes – Bias and Credibility',
        author: 'Media Bias/Fact Check',
        date: '2026',
        url: 'https://mediabiasfactcheck.com/20-minutes/',
        takeaway:
          'Classé « Left-Center Bias » (centre gauche) par Media Bias/Fact Check.',
      },
    ],
    leaningNote:
      'Classé au centre gauche, sans certitude. Sa charte revendique la neutralité ; Media Bias/Fact Check le classe « Left-Center », et FrIdéo le place au centre gauche avec une marge d’incertitude qui englobe le milieu de l’échelle.',
    readership: {
      evidence:
        'ACPM, sites web grand public : 8e rang, 90,3 millions de visites en août 2026 (20minutes.fr). Journal gratuit : pas de diffusion payée certifiée.',
      url: 'https://www.acpm.fr/classements/united-web-sites-gp',
    },
    reach: {
      value: 90300000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'une',
        url: 'https://www.20minutes.fr/feeds/rss-une.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 30,
        covers: '~2,5 jours',
        images: 'all',
        note: 'Le flux « une » accumule les choix de la journée sur plusieurs jours : il sert de front page par défaut. Pas de flux « latest » : les autres URL /feeds/* répondent 403 (vérifié le 2026-10-10).',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  // ——— Centre ———

  {
    id: 'ouest-france',
    name: 'Ouest-France',
    leaning: 'centre',
    paywall: 'partial',
    site: 'https://www.ouest-france.fr',
    feeds: {
      une: 'https://www.ouest-france.fr/rss/une',
      latest: 'https://www.ouest-france.fr/rss-en-continu.xml',
    },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Ouest-France ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/ouest-france',
        takeaway:
          'Score de −0,16 (marge de −0,81 à +0,49), dans la zone « centre » : au milieu du panel, sans orientation nette.',
      },
      {
        title: 'Ouest-France (article encyclopédique)',
        author: 'Wikipédia (avec les fiches ACPM citées en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Ouest-France',
        takeaway:
          'Positionnement politique indiqué par l’article : « Centre-droit, Démocratie chrétienne ». Premier quotidien payant de France par sa diffusion depuis 1975.',
      },
    ],
    leaningNote:
      'Classé au centre. Wikipédia le décrit comme « centre-droit, démocratie chrétienne », mais FrIdéo le place au milieu de son échelle, sans orientation nette. La démocratie chrétienne se situe de part et d’autre du centre : le centre est retenu.',
    readership: {
      evidence:
        'Premier quotidien français, toutes catégories : 580 981 exemplaires payés en France (ACPM, presse quotidienne régionale 2025-2026) ; ouest-france.fr : 1er rang des sites, 185,5 millions de visites (août 2026).',
      url: 'https://www.acpm.fr/classements/pqr',
    },
    reach: {
      value: 185500000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'une',
        url: 'https://www.ouest-france.fr/rss/une',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 10,
        covers: '~30 min',
        images: 'all',
      },
      {
        kind: 'latest',
        url: 'https://www.ouest-france.fr/rss-en-continu.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 10,
        covers: '~30 min',
        images: 'all',
        note: 'Sert exactement les mêmes 10 articles que le flux « une » (vérifié le 2026-10-10).',
      },
    ],
    tdm: {
      reserved: true,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Réservation publiée pour « / » (tdm-reservation: 1) ; « /shopping/ » et « /tourisme/ » ne sont pas réservés.',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'bfmtv',
    name: 'BFMTV',
    leaning: 'centre',
    paywall: 'none',
    site: 'https://www.bfmtv.com',
    feeds: { latest: 'https://www.bfmtv.com/rss/news-24-7/' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe BFMTV ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/bfmtv',
        takeaway:
          'Score de +0,07 (marge de −0,55 à +0,69), dans la zone « centre » : exactement au milieu du panel, sans orientation nette.',
      },
      {
        title: 'Les 50 engagements de BFMTV (charte de déontologie)',
        author: 'BFMTV (groupe RMC-BFM)',
        date: '2024',
        url: 'https://www.bfmtv.com/static/nxt-bfmtv/pdf/charte-deontologie-bfmtv.pdf',
        takeaway:
          "« BFMTV s'engage à garantir le pluralisme et à diffuser une information exacte et conforme à la réalité, qui proscrit toute présentation partiale des faits » (engagements 29-30).",
      },
      {
        title: "BFM-TV (dossier d'analyse)",
        author: 'Acrimed (observatoire des médias)',
        date: '2020',
        url: 'https://www.acrimed.org/+-BFM-TV-+',
        takeaway:
          'Acrimed décrit au contraire une chaîne qui « met la barre (très) à droite » dans certains choix éditoriaux (« Après Conflans, toujours moins de pluralisme sur BFM-TV », décembre 2020).',
      },
    ],
    leaningNote:
      'Classé au centre. Les sources divergent : la charte de la chaîne revendique l’impartialité, Acrimed relève des choix éditoriaux qui penchent à droite, et FrIdéo la place au milieu de son échelle, avec des indices contradictoires. Le centre est aussi la position qu’on lui attribue le plus souvent.',
    readership: {
      evidence:
        'ACPM, sites web grand public : 5e rang, 118,7 millions de visites en août 2026 (Bfmtv.com). Première chaîne d’information en continu française par son audience en ligne.',
      url: 'https://www.acpm.fr/classements/united-web-sites-gp',
    },
    reach: {
      value: 118700000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.bfmtv.com/rss/news-24-7/',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 30,
        covers: '~17 h',
        images: 'all',
      },
    ],
    tdm: {
      reserved: null,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Indéterminé : la sonde sur bfmtv.com est bloquée par un pare-feu (403).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'le-parisien',
    name: 'Le Parisien',
    leaning: 'centre',
    paywall: 'partial',
    site: 'https://www.leparisien.fr',
    feeds: { latest: 'https://feeds.leparisien.fr/leparisien/rss' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Le Parisien ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/le-parisien',
        takeaway:
          'Score de +0,10 (marge de −0,40 à +0,61), dans la zone « centre », sans orientation nette. FrIdéo précise que son échelle ne permet pas de départager Le Parisien et BFMTV.',
      },
      {
        title: 'Le Parisien – Bias and Credibility',
        author: 'Media Bias/Fact Check',
        date: '2026',
        url: 'https://mediabiasfactcheck.com/le-parisien/',
        takeaway:
          'Classé « Right-Center Bias » (centre droit) par Media Bias/Fact Check.',
      },
      {
        title: 'Le Parisien (article encyclopédique)',
        author: 'Wikipédia (avec les chiffres ACPM cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Le_Parisien',
        takeaway:
          "« La ligne éditoriale est généraliste, s'intéressant particulièrement aux faits divers et à l'actualité locale » ; détenu par Bernard Arnault (LVMH) depuis 2015.",
      },
    ],
    leaningNote:
      'Classé au centre. Media Bias/Fact Check le place au centre droit, mais FrIdéo ne le distingue pas du centre, et le journal se veut généraliste. À suivre : selon Wikipédia, Bernard Arnault et Vincent Bolloré ont négocié fin 2025 une possible vente du titre.',
    readership: {
      evidence:
        'ACPM 2025-2026 : 196 365 exemplaires payés en France (2e rang de la presse quotidienne régionale ; 261 437 en comptant Aujourd’hui en France, son édition nationale) ; LeParisien.fr : 12e rang des sites, 61,9 millions de visites (août 2026).',
      url: 'https://www.acpm.fr/classements/pqr',
    },
    reach: {
      value: 61900000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://feeds.leparisien.fr/leparisien/rss',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 100,
        covers: '',
        images: 'none',
        note: "Flux minimal : titre et lien uniquement, aucune image. Les items sans date sont horodatés à l'instant de collecte (ADR-0007), le jour du slug de l'URL (JJ-MM-AAAA, ~96 % des items) servant de garde-fou de fraîcheur. Sans image ni chapô : couverture sans photo, classification sur le titre seul. L'ancien flux « en-continu » répond 200 avec 0 article, et « rss/une » sert des archives de 2019.",
      },
    ],
    tdm: {
      reserved: true,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Réservation publiée (tdm-reservation: 1) avec une politique par agent (GPTBot, ClaudeBot…).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'rfi',
    name: 'RFI',
    leaning: 'centre',
    paywall: 'none',
    site: 'https://www.rfi.fr',
    feeds: { latest: 'https://www.rfi.fr/fr/rss' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe RFI ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/rfi',
        takeaway:
          'Score de −0,11 (marge de −0,61 à +0,40), dans la zone « centre » : au milieu du panel, sans orientation nette.',
      },
      {
        title: 'Nos engagements — Déontologie',
        author: 'France Médias Monde (société mère de RFI et France 24)',
        date: '2026',
        url: 'https://www.francemediasmonde.com/fr/nos-engagements',
        takeaway:
          "« RFI, France 24 et MCD portent un engagement commun : apporter une information libre, indépendante, experte, équilibrée et pluraliste », encadré par une charte d'éthique et de déontologie.",
      },
      {
        title: 'Radio France internationale (article encyclopédique)',
        author: 'Wikipédia',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Radio_France_internationale',
        takeaway:
          "Radio publique française d'information internationale, éditée par France Médias Monde, société de l'audiovisuel extérieur de l'État.",
      },
    ],
    leaningNote:
      'Classé au centre. Média public international, RFI est tenu par sa charte à l’équilibre et au pluralisme, et FrIdéo le place au milieu de son échelle.',
    readership: {
      evidence:
        'ACPM : 38e rang des sites web, 13,6 millions de visites en août 2026 (Rfi.fr). Audience mondiale : 132 relais FM et DAB+, 1 950 radios partenaires selon France Médias Monde.',
      url: 'https://www.acpm.fr/classements/united-web-sites-gp',
    },
    reach: {
      value: 13600000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.rfi.fr/fr/rss',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 23,
        covers: '~16 h',
        images: 'all',
      },
    ],
    tdm: {
      reserved: true,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Réservation publiée (tdm-reservation: 1) ; une sonde de contrôle peut être filtrée par le pare-feu du site (403 observé une fois).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'france-24',
    name: 'France 24',
    leaning: 'centre',
    paywall: 'none',
    site: 'https://www.france24.com',
    feeds: { latest: 'https://www.france24.com/fr/rss' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe France 24 ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/france-24',
        takeaway:
          'Score de −0,03 (marge de −0,53 à +0,48), dans la zone « centre » : le média le plus proche du milieu du panel.',
      },
      {
        title: 'Nos engagements — Déontologie',
        author: 'France Médias Monde (société mère de RFI et France 24)',
        date: '2026',
        url: 'https://www.francemediasmonde.com/fr/nos-engagements',
        takeaway:
          '« RFI, France 24 et MCD portent un engagement commun : apporter une information libre, indépendante, experte, équilibrée et pluraliste ».',
      },
      {
        title: 'France 24 (article encyclopédique)',
        author: 'Wikipédia',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/France_24',
        takeaway:
          'Quatre chaînes d’information en continu de l’audiovisuel public extérieur français (France Médias Monde), diffusées dans 577 millions de foyers.',
      },
    ],
    leaningNote:
      'Classé au centre. Média public international, France 24 est tenu par la charte de France Médias Monde, et FrIdéo le place au milieu exact de son échelle.',
    readership: {
      evidence:
        'ACPM : 48e rang des sites web, 9,5 millions de visites en août 2026 (France24.com). Diffusé dans 577 millions de foyers dans le monde (France Médias Monde).',
      url: 'https://www.acpm.fr/classements/united-web-sites-gp',
    },
    reach: {
      value: 9500000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.france24.com/fr/rss',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 24,
        covers: '~6 h',
        images: 'some',
      },
    ],
    tdm: {
      reserved: true,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Réservation publiée (tdm-reservation: 1) ; une sonde de contrôle peut être filtrée par le pare-feu du site (403 observé une fois).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'courrier-international',
    name: 'Courrier international',
    leaning: 'centre',
    paywall: 'partial',
    site: 'https://www.courrierinternational.com',
    feeds: { latest: 'https://www.courrierinternational.com/feed/all/rss.xml' },
    leaningSources: [
      {
        title: 'Courrier international (article encyclopédique)',
        author: 'Wikipédia (avec les chiffres ACPM cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Courrier_international',
        takeaway:
          "« Sa ligne éditoriale social-démocrate vise à offrir un regard étranger sur l'actualité » ; hebdomadaire du groupe Le Monde, diffusion 161 069 exemplaires (2021).",
      },
      {
        title: 'Courrier International — profil de média',
        author: 'eurotopics (Bertelsmann Stiftung)',
        date: '2026',
        url: 'https://www.eurotopics.net/fr/148466/courrier-international',
        takeaway:
          'Orientation politique indiquée : « libéral » ; diffusion de 159 000 exemplaires (2022), articles en partie payants.',
      },
      {
        title:
          'Courrier International : orientation politique, propriétaire et fiabilité',
        author: 'Lucide (observatoire de médias)',
        date: '2026',
        url: 'https://lucideinfo.fr/medias/courrier-international',
        takeaway:
          'Repère éditorial « Centre-gauche » ; propriété : Fonds pour l’indépendance de la presse, groupe Le Monde.',
      },
    ],
    leaningNote:
      'Classé au centre. FrIdéo ne couvre pas ce titre, et les autres sources divergent : « social-démocrate » pour Wikipédia, « libéral » pour eurotopics, « centre-gauche » pour Lucide. Faute de convergence, et parce que l’hebdomadaire se définit par son ouverture internationale plutôt que par une position partisane, le centre est retenu.',
    readership: {
      evidence:
        'ACPM, presse magazine 2025-2026 : 39e rang, 162 073 exemplaires payés en France ; CourrierInternational.com : 56e rang des sites, 7,9 millions de visites (août 2026).',
      url: 'https://www.acpm.fr/classements/pmag',
    },
    reach: {
      value: 7900000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.courrierinternational.com/feed/all/rss.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 20,
        covers: '~4 h',
        images: 'all',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'lexpress',
    name: "L'Express",
    leaning: 'centre',
    paywall: 'partial',
    site: 'https://www.lexpress.fr',
    feeds: { latest: 'https://www.lexpress.fr/rss/alaune.xml' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe L'Express ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/l-express',
        takeaway:
          'Score de +0,18 (marge de −0,43 à +0,78), dans la zone « centre », sans orientation nette. 6 familles d’indices sur 9.',
      },
      {
        title:
          "L'Express (article encyclopédique, section « Ligne éditoriale »)",
        author: 'Wikipédia (avec les ouvrages et articles cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/L%27Express',
        takeaway:
          'Hebdomadaire fondé en 1953, classé selon les époques et les directions du centre gauche (mendésiste, social-libéral) au centre droit.',
      },
    ],
    leaningNote:
      'Classé au centre. Son positionnement a varié selon les époques, du centre gauche mendésiste de ses débuts au centre droit libéral des dernières décennies, et FrIdéo ne le distingue pas du centre aujourd’hui. C’est l’un des classements les plus discutables de cette liste.',
    readership: {
      evidence:
        'ACPM, presse magazine 2025-2026 : 54e rang, 118 937 exemplaires payés en France ; Lexpress.fr : 62e rang des sites, 6,7 millions de visites (août 2026).',
      url: 'https://www.acpm.fr/classements/pmag',
    },
    reach: {
      value: 6700000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.lexpress.fr/rss/alaune.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 100,
        covers: '~5 jours',
        images: 'all',
        note: 'Flux « à la une » volumineux (100 articles) : traité en flux « latest », 10 articles récents pour la front page.',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'la-croix',
    name: 'La Croix',
    leaning: 'centre',
    paywall: 'partial',
    site: 'https://www.la-croix.com',
    feeds: { latest: 'https://www.la-croix.com/rss' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe La Croix ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/la-croix',
        takeaway:
          'Score de +0,13 (marge de −0,52 à +0,77), dans la zone « centre », sans orientation nette. FrIdéo note que la tradition catholique du titre le tire vers le centre droit, alors que les mesures directes le placent au centre.',
      },
      {
        title: 'La Croix : orientation politique, propriétaire et fiabilité',
        author: 'Lucide (observatoire de médias)',
        date: '2026-08-12',
        url: 'https://lucideinfo.fr/medias/la-croix',
        takeaway:
          'Repère éditorial « Centre-droit » ; propriété : groupe Bayard (association des Assomptionnistes), qui publie aussi sa charte éditoriale.',
      },
      {
        title: 'La Croix (article encyclopédique)',
        author: 'Wikipédia (avec les chiffres ACPM cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/La_Croix',
        takeaway:
          "Quotidien catholique d'information politique et générale, édité par le groupe Bayard depuis sa fondation en 1883 ; diffusion 91 762 exemplaires (2022).",
      },
    ],
    leaningNote:
      'Classé au centre. Lucide le place au centre droit, mais FrIdéo le situe au centre, sans orientation nette, et l’héritage démocrate-chrétien du journal se situe de part et d’autre du centre. Le classement suit FrIdéo.',
    readership: {
      evidence:
        'ACPM, quotidiens nationaux 2025-2026 : 6e rang, 73 595 exemplaires payés en France ; La-croix.com : 86e rang des sites, 3,5 millions de visites (août 2026).',
      url: 'https://www.acpm.fr/classements/pqn',
    },
    reach: {
      value: 3500000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.la-croix.com/rss',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 50,
        covers: '~16 h',
        images: 'all',
        note: 'Flux général, toutes rubriques (religion et culture comprises) : les rubriques sont tranchées par la classification (#4), pas par le choix du flux. Le flux /rss/france (actualité nationale) existe si un périmètre restreint devenait souhaitable.',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'challenges',
    name: 'Challenges',
    leaning: 'centre',
    paywall: 'partial',
    site: 'https://www.challenges.fr',
    feeds: { latest: 'https://www.challenges.fr/rss.xml' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Challenges ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/challenges',
        takeaway:
          'Score de −0,10 (marge de −0,84 à +0,63), dans la zone « centre ». La marge englobe le milieu de l’échelle et seules 4 familles d’indices sur 9 couvrent le média : la zone n’est qu’indicative.',
      },
      {
        title: 'Challenges (article encyclopédique)',
        author: 'Wikipédia',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Challenges',
        takeaway:
          'Magazine économique fondé en 1982, devenu un hebdomadaire d’information générale en 2021, détenu à 100 % par LVMH depuis décembre 2025. En 2017, des journalistes déploraient que leur journal « roule pour Macron » ; en 2022, une couverture hostile à Jean-Luc Mélenchon, imposée par Claude Perdriel, a provoqué des remous dans la rédaction.',
      },
      {
        title:
          'La présidentielle à Challenges : les « observations » de la société des journalistes (SDJ)',
        author: 'Acrimed',
        date: '2017-03-31',
        url: 'https://www.acrimed.org/La-presidentielle-a-Challenges-les-observations',
        takeaway:
          'La société des journalistes dénonce le parti pris du site en faveur d’Emmanuel Macron, et les interventions du directeur de la publication auprès de l’équipe web après un article critique envers lui.',
      },
    ],
    leaningNote:
      'Classé au centre, sans certitude : FrIdéo le place dans cette zone, mais seules 4 familles d’indices sur 9 le couvrent. Les épisodes connus vont dans les deux sens : des couvertures hostiles à Marine Le Pen et à Jean-Luc Mélenchon imposées par la direction en 2022, un parti pris pro-Macron dénoncé par la société des journalistes en 2017. Aucune source ne le place ailleurs qu’au centre.',
    readership: {
      evidence:
        'ACPM, presse magazine 2025-2026 : 232 050 exemplaires diffusés ; Challenges.fr : 77e rang des sites web grand public, 4 186 317 visites en septembre 2026.',
      url: 'https://www.acpm.fr/classements/united-web-sites-gp',
    },
    reach: {
      value: 4186317,
      unit: 'visits',
      asOf: '2026-09',
      source: 'ACPM',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.challenges.fr/rss.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 50,
        covers: '~2 j',
        images: 'all',
        note: 'Flux unique du média, toutes rubriques confondues (le hors-nuit se filtre à la classification, issue #4) ; titres et dates en CDATA (corrigé côté parseur). Chaque article porte un marqueur rssplus:free (0/1) : un indicateur de paywall du média lui-même.',
      },
    ],
    tdm: {
      reserved: true,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Réservation publiée : /.well-known/tdmrep.json redirige vers /tdmrep.json, qui publie tdm-reservation: 1 pour tout le site. Le site bloque par ailleurs GPTBot, CCBot et PerplexityBot (vérifié le 2026-10-10) : un blocage anti-IA, distinct de la réservation TDM.',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  // ——— Centre droit ———

  {
    id: 'tf1-info',
    name: 'TF1 Info',
    leaning: 'centre-droite',
    paywall: 'none',
    site: 'https://www.tf1info.fr',
    feeds: { latest: 'https://www.tf1info.fr/feeds/rss-une.xml' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe TF1 INFO ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/tf1-info',
        takeaway:
          'Score de +0,36 (marge de −0,31 à +1,03), dans la zone « centre droit ». La marge englobe le milieu de l’échelle, alors que la perception du public, mesurée par enquête, le place nettement à droite (+1,30).',
      },
      {
        title: 'LCI / TF1 Info (article encyclopédique)',
        author: 'Wikipédia',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/LCI',
        takeaway:
          'Chaîne d’information du groupe TF1 (privé, groupe Bouygues), devenue la marque d’information « TF1 Info » ; elle ne revendique aucune ligne partisane.',
      },
    ],
    leaningNote:
      'Classé au centre droit, sans certitude. Interrogé par enquête, le public perçoit TF1 Info à droite (+1,30 sur cet indice FrIdéo), mais les autres indices le placent au centre. Le score d’ensemble tombe dans la zone « centre droit », avec une marge d’incertitude qui englobe le milieu de l’échelle.',
    readership: {
      evidence:
        'Absent du classement des sites de l’ACPM : son audience est mesurée par Médiamétrie. Retenu comme marque d’information de TF1, première chaîne de télévision privée française.',
    },
    reach: {
      value: 11960000,
      unit: 'visits',
      source: 'Semrush',
      asOf: '2026-08',
      estimated: true,
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.tf1info.fr/feeds/rss-une.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 100,
        covers: '~126 jours',
        images: 'all',
        note: 'Malgré son nom, ce flux est un feu complet (JT, émissions, recettes, météo) : traité en flux « latest », 10 articles récents pour la front page. (2026-11-06 : le flux conserve ses anciens items, 126 jours couverts au total).',
      },
    ],
    tdm: {
      reserved: true,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Réservation publiée (tdm-reservation: 1, tdm-policy sur tf1info.fr).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'le-point',
    name: 'Le Point',
    leaning: 'centre-droite',
    paywall: 'partial',
    site: 'https://www.lepoint.fr',
    feeds: {
      latest: 'https://www.lepoint.fr/arc/outboundfeeds/rss/?outputType=xml',
    },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Le Point ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/le-point',
        takeaway:
          'Score de +0,56 (marge de −0,09 à +1,22), dans la zone « centre droit ». La marge englobe de justesse le milieu de l’échelle : les données seules ne tranchent pas. 5 familles d’indices sur 9 ; propriétaire : François Pinault (Artémis).',
      },
      {
        title: 'Le Point – Bias and Credibility',
        author: 'Media Bias/Fact Check',
        date: '2024-11-09',
        url: 'https://mediabiasfactcheck.com/le-point-bias/',
        takeaway:
          'Classé « Right-Center » (centre droit), d’après le choix des sujets et des positions éditoriales qui penchent modérément à droite, avec des points de vue variés. Fiabilité factuelle jugée « High » (élevée).',
      },
      {
        title: 'Le Point : orientation politique, propriétaire et fiabilité',
        author: 'Lucide (observatoire de médias)',
        date: '2026-08-13',
        url: 'https://lucideinfo.fr/medias/le-point',
        takeaway:
          'Repère éditorial « Centre-droit » ; ligne libérale-conservatrice ; propriétaire : François-Henri Pinault (Kering, luxe).',
      },
    ],
    leaningNote:
      'Classé au centre droit. FrIdéo le place dans cette zone, avec une marge d’incertitude qui englobe de justesse le milieu de l’échelle, et les autres sources concordent : « Right-Center » pour Media Bias/Fact Check, « Centre-droit » pour Lucide. Aucune ne le place à gauche. Sa tradition libérale-conservatrice (il a été fondé en 1972 par des journalistes de L’Express) ne suffit pas à le classer à droite : FrIdéo le distingue nettement du Figaro (+0,56 contre +1,02).',
    readership: {
      evidence:
        'ACPM, presse magazine 2025-2026 : 20e rang, 263 528 exemplaires payés en France (hebdomadaire) ; LePoint.fr : 51e rang des sites web grand public, 8 589 980 visites en septembre 2026.',
      url: 'https://www.acpm.fr/classements/united-web-sites-gp',
    },
    reach: {
      value: 8589980,
      unit: 'visits',
      asOf: '2026-09',
      source: 'ACPM',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.lepoint.fr/arc/outboundfeeds/rss/?outputType=xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 100,
        covers: '~2 j',
        images: 'all',
        note: 'Endpoint de syndication Arc XP, non documenté publiquement par Le Point (même mécanisme que Libération, issue #11) : 100 articles au plus (~2 j de couverture), tous avec image. Les pages du site restent bloquées par un anti-bot (403) mais pas cet endpoint ; il pourrait être restreint ou supprimé sans préavis.',
      },
    ],
    tdm: {
      reserved: null,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Indéterminé : la sonde sur lepoint.fr est bloquée par un anti-bot (403), le flux de syndication seul répond.',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'lopinion',
    name: "L'Opinion",
    leaning: 'centre-droite',
    paywall: 'partial',
    site: 'https://www.lopinion.fr',
    feeds: { latest: 'https://www.lopinion.fr/index.rss' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe L'Opinion ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/l-opinion',
        takeaway:
          'Score de +0,60 (marge de −0,05 à +1,25), dans la zone « centre droit ». La marge englobe de justesse le milieu de l’échelle ; 5 familles d’indices sur 9, qui penchent toutes à droite (propriétaire +0,42, charte +0,77, vocabulaire +0,64).',
      },
      {
        title: "L'Opinion (quotidien français) (article encyclopédique)",
        author: 'Wikipédia',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/L%27Opinion_(quotidien_fran%C3%A7ais)',
        takeaway:
          '« Le journal revendique être pro-business » ; sa ligne est définie « libérale, pro-européenne, pro-business » par son fondateur ; « il suit une ligne qui s’affirme "néolibérale" selon Marianne » ; « la majorité des articles du site internet sont réservés aux abonnés ».',
      },
      {
        title:
          '« La ligne éditoriale de mon journal sera libérale, probusiness et proeuropéenne »',
        author: 'Xavier Ternisien, Le Monde',
        date: '2013-04-05',
        url: 'https://www.lemonde.fr/actualite-medias/article/2013/04/08/nicolas-beytout-la-ligne-editoriale-de-mon-journal-sera-liberale-probusiness-et-proeuropeenne_3155791_3236.html',
        takeaway:
          '« Avoir une ligne "pro-business", c’est défendre l’idée que l’entreprise est le meilleur lieu pour produire la richesse » : la déclaration fondatrice de Nicolas Beytout.',
      },
    ],
    leaningNote:
      'Classé au centre droit, sans certitude. Son fondateur, Nicolas Beytout, revendique un libéralisme « pas de droite », quand Marianne lui prête une ligne « néolibérale ». FrIdéo le place dans la zone « centre droit » (+0,60), entre Le Point et le JDD : sa marge d’incertitude englobe de justesse le milieu de l’échelle, mais tous ses indices penchent à droite.',
    readership: {
      evidence:
        'Membre de l’ACPM : 633 000 lecteurs au premier semestre 2026 ; Lopinion.fr : 125e rang des sites web grand public, 1 251 374 visites en septembre 2026. Pas de diffusion payée certifiée dans les classements utilisés ici.',
      url: 'https://www.acpm.fr/classements/united-web-sites-gp',
    },
    reach: {
      value: 1251374,
      unit: 'visits',
      asOf: '2026-09',
      source: 'ACPM',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.lopinion.fr/index.rss',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 250,
        covers: '~9 j',
        images: 'all',
        note: 'Flux index « temps réel » du média, le plus complet disponible : 250 articles (~9 jours), ~17 articles seulement dans la fenêtre des 24 h.',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404). Le site bloque GPTBot, CCBot et PerplexityBot (vérifié le 2026-10-10) : un blocage anti-IA, pas une réservation TDM.',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  // ——— Droite ———

  {
    id: 'le-figaro',
    name: 'Le Figaro',
    leaning: 'droite',
    paywall: 'partial',
    site: 'https://www.lefigaro.fr',
    feeds: {
      une: 'https://www.lefigaro.fr/rss/figaro_actualites.xml',
      latest: 'https://www.lefigaro.fr/rss/figaro_flash-actu.xml',
    },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Le Figaro ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/le-figaro',
        takeaway:
          'Score de +1,02 (marge de +0,50 à +1,55), dans la zone « droite », sur 7 familles d’indices : le classement à droite est net.',
      },
      {
        title:
          'Le Figaro (article encyclopédique, section « Ligne éditoriale »)',
        author: 'Wikipédia (avec les articles de presse cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Le_Figaro',
        takeaway:
          "« Le Figaro, d'après son directeur, se considère comme un journal de droite et de centre droit » ; sa ligne est issue des familles gaulliste, libérale et conservatrice.",
      },
      {
        title:
          'La rédaction du Figaro demande à sa direction de clarifier le positionnement politique',
        author: "Ouest-France (reprise d'AFP)",
        date: '2024-07-02',
        url: 'https://www.ouest-france.fr/medias/la-redaction-du-figaro-demande-a-sa-direction-de-clarifier-le-positionnement-politique-52ca739e-f75e-4e50-874c-da12028d7ab4',
        takeaway:
          'Une centaine de journalistes du Figaro ont écrit à leur direction après un éditorial jugé favorable au RN, pour lui demander de clarifier la position politique du journal (juillet 2024).',
      },
      {
        title: 'Le Figaro – Bias and Credibility',
        author: 'Media Bias/Fact Check',
        date: '2026',
        url: 'https://mediabiasfactcheck.com/le-figaro/',
        takeaway:
          'Classé « Right-Center Bias » (centre droit) par Media Bias/Fact Check, alors que FrIdéo le place dans la zone « droite ».',
      },
    ],
    leaningNote:
      'Classé à droite. Le journal se définit lui-même « de droite et de centre droit », et FrIdéo le place nettement dans la zone « droite ». Les sources divergent sur la nuance : Media Bias/Fact Check le classe au centre droit, tandis que plusieurs articles relèvent un rapprochement avec l’extrême droite sous la direction d’Alexis Brézet (Wikipédia, 2021-2024).',
    readership: {
      evidence:
        'ACPM, quotidiens nationaux 2025-2026 : 2e rang, 397 194 exemplaires payés en France ; LeFigaro.fr : 4e rang des sites, 125,9 millions de visites (août 2026).',
      url: 'https://www.acpm.fr/classements/pqn',
    },
    reach: {
      value: 125900000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'une',
        url: 'https://www.lefigaro.fr/rss/figaro_actualites.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 19,
        covers: '~14 h',
        images: 'some',
        note: 'HTTP 403 du 8 au 31 octobre 2026 (challenge Cloudflare, cf-mitigated: challenge) : résolu, le flux répond de nouveau 200 (reprise vérifiée le 2026-11-06, issue #39). 18 à 19 articles sur 19 portent une image selon les runs.',
      },
      {
        kind: 'latest',
        url: 'https://www.lefigaro.fr/rss/figaro_flash-actu.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 20,
        covers: '~3 h',
        images: 'all',
      },
    ],
    tdm: {
      reserved: true,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Réservation publiée (tdm-reservation: 1).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'cnews',
    name: 'CNews',
    leaning: 'droite',
    paywall: 'none',
    site: 'https://www.cnews.fr',
    feeds: { latest: 'https://www.cnews.fr/rss.xml' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe CNews ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/cnews',
        takeaway:
          'Score de +0,96 (marge de +0,28 à +1,64), dans la zone « droite » : statistiquement impossible à distinguer du Figaro sur cette échelle.',
      },
      {
        title:
          "Pluralisme des courants de pensée et d'opinion : mise en demeure de CNews",
        author:
          'Arcom (autorité de régulation de la communication audiovisuelle et numérique)',
        date: '2026-06',
        url: 'https://www.arcom.fr/presse/pluralisme-des-courants-de-pensee-et-dopinion-mise-en-demeure-de-cnews',
        takeaway:
          "L'Arcom a mis en demeure CNews de se conformer à l'exigence d'expression pluraliste des courants de pensée et d'opinion, constatant un « déséquilibre manifeste et durable » dans ses débats.",
      },
      {
        title: 'CNews (article encyclopédique, section « Ligne éditoriale »)',
        author: 'Wikipédia (avec les rapports RSF et articles cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/CNews',
        takeaway:
          "Ligne éditoriale « très ancrée à droite et conservatrice, avec une orientation marquée de plus en plus à l'extrême droite » ; un rapport de RSF (nov. 2025) a analysé les temps d'antenne de la chaîne.",
      },
    ],
    leaningNote:
      'Classé à droite. FrIdéo le place nettement dans la zone « droite », l’Arcom l’a mis en demeure pour manque de pluralisme, et Wikipédia décrit une ligne conservatrice. Certaines sources parlent d’extrême droite, une qualification que l’Arcom écarte ; Prisme n’ayant pas de catégorie extrême droite, il serait de toute façon classé à droite.',
    readership: {
      evidence:
        'ACPM : 22e rang des sites web, 30,2 millions de visites en août 2026 (Cnews.fr). Chaîne d’information en continu du groupe Canal+ (Vincent Bolloré).',
      url: 'https://www.acpm.fr/classements/united-web-sites-gp',
    },
    reach: {
      value: 30200000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.cnews.fr/rss.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 100,
        covers: '~33 h',
        images: 'all',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'europe-1',
    name: 'Europe 1',
    leaning: 'droite',
    paywall: 'none',
    site: 'https://www.europe1.fr',
    feeds: { latest: 'https://www.europe1.fr/rss.xml' },
    leaningSources: [
      {
        title: 'Europe 1, des yéyés à la droite conservatrice',
        author: 'Le Monde, rubrique Médias',
        date: '2021-07-28',
        url: 'https://www.lemonde.fr/actualite-medias/article/2021/07/28/europe-1-des-yeyes-a-la-droite-conservatrice_6089737_3236.html',
        takeaway:
          'Après le rachat de Lagardère par Vincent Bolloré, Le Monde décrit le virage d’Europe 1 vers une droite conservatrice, porté par ses éditorialistes et par des émissions communes avec CNews.',
      },
      {
        title:
          "À Europe 1, le virage à droite toute met à l'épreuve les salariés",
        author: 'Télérama',
        date: '2024',
        url: 'https://www.telerama.fr/radio/a-europe-1-le-virage-a-droite-toute-met-a-l-epreuve-les-salaries-7021993.php',
        takeaway:
          "Télérama documente le « fléchissement réactionnaire » de la station (arrivée de Cyril Hanouna, figures de CNews) et les tensions internes qu'il provoque.",
      },
      {
        title:
          'Europe 1 (article encyclopédique, section « Ligne éditoriale »)',
        author: 'Wikipédia (avec les articles de presse cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Europe_1',
        takeaway:
          "« À partir de 2021 […] l'influence [de Vincent Bolloré] sur la ligne éditoriale est jugée grandissante, traduisant un virage éditorial à droite, voire à l'extrême droite ».",
      },
      {
        title:
          "« Pas de volonté idéologique » : Arnaud Lagardère se défend du changement de ligne éditoriale d'Europe 1",
        author: 'Puremédias',
        date: '2025',
        url: 'https://www.ozap.com/actu/pas-de-volonte-ideologique-arnaud-lagardere-se-defend-du-changement-de-ligne-editoriale-d-europe-1/649742',
        takeaway:
          'La direction conteste toute « volonté idéologique » et défend sa ligne par les audiences (2,65 millions d’auditeurs par jour). C’est le point de vue opposé à celui de la presse spécialisée.',
      },
    ],
    leaningNote:
      'Classé à droite, pour sa ligne actuelle. Avant 2021, la station était classée au centre ; la presse spécialisée et Wikipédia décrivent depuis un virage à droite. La direction le conteste : Arnaud Lagardère dément toute « volonté idéologique » et justifie l’évolution par les audiences (Puremédias, 2025). FrIdéo ne couvre pas Europe 1.',
    readership: {
      evidence:
        'ACPM : 75e rang des sites web, 4,7 millions de visites en août 2026 (Europe1.fr). Radio généraliste écoutée par 2,65 millions de personnes chaque jour (vague Médiamétrie citée par Puremédias).',
      url: 'https://www.acpm.fr/classements/united-web-sites-gp',
    },
    reach: {
      value: 4700000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.europe1.fr/rss.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 50,
        covers: '~25 h',
        images: 'all',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'le-jdd',
    name: 'Le JDD',
    leaning: 'droite',
    paywall: 'partial',
    site: 'https://www.lejdd.fr',
    feeds: {
      une: 'https://www.lejdd.fr/rss/a-la-une.xml',
      latest: 'https://www.lejdd.fr/rss.xml',
    },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe JDD ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/jdd',
        takeaway:
          'Score de +0,95 (marge de +0,31 à +1,60), dans la zone « droite ». FrIdéo mesure le changement de ligne : −0,16 avant juin 2023, +0,30 juste après, +0,57 un an plus tard.',
      },
      {
        title:
          "« Nous n'avons pas gagné » : les journalistes du JDD mettent fin à 40 jours de grève",
        author: 'France 24',
        date: '2023-08-01',
        url: 'https://www.france24.com/fr/france/20230801-nous-n-avons-pas-gagn%C3%A9-les-journalistes-du-jdd-mettent-fin-%C3%A0-40-jours-de-gr%C3%A8ve',
        takeaway:
          'La rédaction a fait 40 jours de grève contre la nomination de Geoffroy Lejeune (ex-directeur de Valeurs actuelles) à la tête du journal, entérinée le 1er août 2023.',
      },
      {
        title:
          'La fin de la grève au « Journal du dimanche » laisse un goût amer',
        author: 'Le Monde',
        date: '2023-08-01',
        url: 'https://www.lemonde.fr/economie/article/2023/08/01/la-fin-de-la-greve-au-journal-du-dimanche-laisse-un-gout-amer_6184121_3234.html',
        takeaway:
          'Le Monde confirme la fin du conflit et décrit la reprise en main éditoriale de l’hebdomadaire (groupe Lagardère, Vincent Bolloré).',
      },
    ],
    leaningNote:
      'Classé à droite, pour sa rédaction actuelle. Avant juin 2023, le JDD se situait au centre (FrIdéo mesure −0,16 de janvier 2022 à juin 2023). Le classement vaut pour le journal depuis l’arrivée de Geoffroy Lejeune à sa tête, en 2023 : le changement est daté et mesuré.',
    readership: {
      evidence:
        'ACPM, presse du 7e jour 2025-2026 : 9e rang, 118 153 exemplaires payés en France ; LeJDD.fr : 88e rang des sites, 3,4 millions de visites (août 2026).',
      url: 'https://www.acpm.fr/classements/p7j',
    },
    reach: {
      value: 3400000,
      unit: 'visits',
      source: 'ACPM',
      asOf: '2026-08',
    },
    feedChecks: [
      {
        kind: 'une',
        url: 'https://www.lejdd.fr/rss/a-la-une.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 9,
        covers: '~11 h',
        images: 'none',
        note: 'HTTP 403 depuis 2026-10-08 (challenge Cloudflare, cf-mitigated: challenge) : le signal Une est perdu, rss.xml reste OK. On garde le flux pour une reprise automatique ; si le 403 persiste ~1 semaine, retirer feeds.une (issue #39).',
      },
      {
        kind: 'latest',
        url: 'https://www.lejdd.fr/rss.xml',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 50,
        covers: '~2 jours',
        images: 'all',
        note: "Flux le plus complet, toutes rubriques (séries et ciné compris) : le hors-nuit est retiré par la classification (#4), jamais par le choix du flux. Le flux rss/politique.xml (50 articles, ~7 jours) reste l'alternative si un filtrage amont devenait nécessaire.",
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'valeurs-actuelles',
    name: 'Valeurs actuelles',
    leaning: 'droite',
    paywall: 'partial',
    site: 'https://www.valeursactuelles.com',
    feeds: { latest: 'https://www.valeursactuelles.com/feed' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Valeurs actuelles ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/valeurs-actuelles',
        takeaway:
          'Score de +1,87 (marge de +1,28 à +2,46) : le plus à droite des 30 médias du panel, sur 6 familles d’indices.',
      },
      {
        title:
          'Valeurs actuelles (article encyclopédique, section « Positionnement politique »)',
        author: 'Wikipédia (avec les articles cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Valeurs_actuelles',
        takeaway:
          "Selon Le Monde (2012), Valeurs actuelles a une ligne « conservatrice, plus à droite que celle du Figaro » ; selon Le Figaro lui-même, il est « tantôt décrit comme classé à l'extrême droite », « réputé clairement à droite ».",
      },
    ],
    leaningNote:
      'Classé à droite. FrIdéo le place à l’extrémité droite de son échelle, dans la zone « extrême droite » ; Prisme n’ayant pas de catégorie extrême droite, il est rattaché à la droite. Les sources divergent sur la nuance : une ligne « conservatrice, plus à droite que celle du Figaro » pour Le Monde ; « tantôt décrit comme classé à l’extrême droite », « réputé clairement à droite » pour Le Figaro.',
    readership: {
      evidence:
        'ACPM, presse magazine 2025-2026 : 89e rang, 61 124 exemplaires payés en France. Absent du classement des sites web de l’ACPM (vérifié le 12 octobre 2026) ; visites estimées par Semrush, relevé de janvier 2026 environ. Estimation non certifiée et ancienne.',
      url: 'https://hypestat.com/info/valeursactuelles.com',
    },
    reach: {
      value: 1053388,
      unit: 'visits',
      asOf: '2026-01',
      source: 'Hypestat (miroir Semrush)',
      estimated: true,
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.valeursactuelles.com/feed',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 10,
        covers: '~7 h',
        images: 'none',
        note: 'Le flux historique « /rss » ne contient aucune date ; « /feed » sert les mêmes articles avec dates, mais sans image.',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'atlantico',
    name: 'Atlantico',
    leaning: 'droite',
    paywall: 'partial',
    site: 'https://www.atlantico.fr',
    feeds: { latest: 'https://rss.atlantico.fr' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Atlantico ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/atlantico',
        takeaway:
          'Score de +1,08 (marge de +0,29 à +1,87), dans la zone « droite », 27e sur 30 en partant de la gauche. Seules 4 familles d’indices sur 9 le couvrent directement : une part importante du score vient de la tradition fondatrice du média plutôt que de mesures directes.',
      },
      {
        title: 'Atlantico (article encyclopédique, section « Positionnement »)',
        author: 'Wikipédia (avec les articles cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Atlantico',
        takeaway:
          '« Classé à droite ou droite dure et parfois catégorisé comme néo-conservateur » ; selon Le Monde (avril 2017), « il tente une voie hybride : libéral et classé à droite ».',
      },
      {
        title:
          'Le site Atlantico, « une sensibilité de droite, mais pas militant »',
        author: 'Rue89 (Nolwenn Le Blevennec)',
        date: '2011-02-28',
        url: 'https://www.nouvelobs.com/rue89/rue89-medias/20110228.RUE1103/le-site-atlantico-une-sensibilite-de-droite-mais-pas-militant.html',
        takeaway:
          '« Une sensibilité de droite, mais pas militant », alors que le site se défend d’être « de droite ».',
      },
    ],
    leaningNote:
      'Classé à droite. FrIdéo le place nettement dans la zone « droite », ce que confirment Wikipédia (« à droite ou droite dure »), Le Monde (« libéral et classé à droite ») et Rue89 (« une sensibilité de droite, mais pas militant »). Les sources ne divergent que sur l’intensité : droite ou droite dure.',
    readership: {
      evidence:
        'Pas de certification ACPM pour le site. Environ 360 000 visites par mois selon Semrush (août 2026), du même ordre que Blast. Estimation non certifiée.',
      url: 'https://fr.semrush.com/website/atlantico.fr/overview/',
    },
    reach: {
      value: 374450,
      unit: 'visits',
      source: 'Semrush',
      asOf: '2026-08',
      estimated: true,
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://rss.atlantico.fr',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 15,
        covers: '~1 jour',
        images: 'all',
        note: 'Le flux général « Actualités » est servi sur le sous-domaine rss.atlantico.fr (déclaré dans le HTML du site) : les URLs usuelles /rss et /feed répondent 404. Chapôs partout, images sur tous les items ; contribution 24 h : ~13 articles.',
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404, redirections suivies).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },

  {
    id: 'causeur',
    name: 'Causeur',
    leaning: 'droite',
    paywall: 'partial',
    site: 'https://www.causeur.fr',
    feeds: { latest: 'https://www.causeur.fr/feed' },
    leaningSources: [
      {
        title:
          "FrIdéo : où se situe Causeur ? (échelle d'idéologie de 30 médias français)",
        author: 'Amr Sobhy, Le French News Lab (ICNLSP 2026)',
        date: '2026',
        url: 'https://frenchnewslab.org/fr/medias/causeur',
        takeaway:
          'Score de +1,53 (marge de +0,87 à +2,19), dans la zone « extrême droite », 28e sur 30 en partant de la gauche. 5 familles d’indices sur 9 le couvrent directement ; le magazine est contrôlé par sa fondatrice.',
      },
      {
        title: 'Causeur (article encyclopédique, section « Ligne éditoriale »)',
        author: 'Wikipédia (avec les articles cités en notes)',
        date: '2026',
        url: 'https://fr.wikipedia.org/wiki/Causeur',
        takeaway:
          "« À ses débuts, le magazine est généralement classé parmi la droite réactionnaire, avant d'être à partir de 2019, le plus souvent, classé à l'extrême droite » ; selon Le Monde (2013), « une revue vendue à 10 000 exemplaires volontiers réactionnaire ».",
      },
      {
        title: 'Causeur (Talker) - Bias and Credibility',
        author: 'Media Bias/Fact Check',
        date: '',
        url: 'https://mediabiasfactcheck.com/causeur-talker-bias/',
        takeaway:
          'Classé « Far-Right Biased » (extrême droite) et « questionable » (peu fiable) par Media Bias/Fact Check : un classement cohérent avec FrIdéo. La fiabilité des médias n’entre pas dans le classement de Prisme.',
      },
    ],
    leaningNote:
      'Classé à droite. FrIdéo le place dans la zone « extrême droite », rattachée à la droite chez Prisme, comme pour Valeurs actuelles. Les sources décrivent une évolution : d’abord rangé dans la « droite réactionnaire », le magazine est le plus souvent classé à l’extrême droite depuis 2019.',
    readership: {
      evidence:
        'Pas de certification ACPM. Environ 242 000 visites par mois selon Semrush (février 2026). Pour le papier, chiffres déclarés par le magazine en 2018 : 7 800 abonnés, 6 500 à 9 000 exemplaires vendus en kiosque. Aucune donnée certifiée.',
      url: 'https://fr.semrush.com/website/causeur.fr/overview/',
    },
    reach: {
      value: 315089,
      unit: 'visits',
      source: 'Hypestat (miroir Semrush)',
      asOf: '2025-09',
      estimated: true,
    },
    feedChecks: [
      {
        kind: 'latest',
        url: 'https://www.causeur.fr/feed',
        checkedAt: OUTLETS_CHECKED_AT,
        status: 200,
        items: 10,
        covers: '~5 h',
        images: 'none',
        note: "Chapôs partout (médiane ~360 caractères), aucune image dans le flux, texte complet embarqué en content:encoded (le collector n'en garde que titre et chapô, ADR-0003). Contribution 24 h : ~6 articles.",
      },
    ],
    tdm: {
      reserved: false,
      checkedAt: OUTLETS_CHECKED_AT,
      note: 'Pas de tdmrep.json (404).',
    },
    imagePolicy: { display: 'shown', withdrawn: [] },
    imagePermission: { status: 'not-asked' },
  },
];

/** Outlets kept out of the Edition, with the reason and the date checked. */
export const excludedOutlets: ExcludedOutlet[] = [
  {
    id: 'marianne',
    name: 'Marianne',
    reason:
      "L'arête AWS WAF de marianne.net répond 405 (captcha) aux IP des runners GitHub et 403 aux IP datacenter en général, quel que soit le User-Agent : échec dans 144/144 exécutions CI depuis la première (2026-10-06), zéro contribution (sonde du 2026-10-16, ADR-0021). Un miroir Google News a été examiné puis rejeté : ses descriptions ne répètent que le titre — classification headline-only pour un média politique, pas d'images, résumés appauvris. Réintégrer avec le flux direct https://www.marianne.net/rss.xml (200 confirmé depuis une IP résidentielle : 20 articles, ~32 h, images toutes) dès que le WAF laisse passer les IP CI, et re-sourcer le Leaning.",
    publicReason:
      'Le site de Marianne bloque automatiquement nos programmes de collecte, malgré de nombreuses tentatives. Nous l’ajouterons dès que ce blocage sera levé.',
    checkedAt: '2026-10-16',
  },
  {
    id: 'lesechos',
    name: 'Les Échos',
    reason:
      'Flux RSS bloqués : lesechos.fr/rss/* répond 403 (une, actualités, rubriques), vérifié le 2026-10-10.',
    publicReason:
      'Les Échos bloque l’accès de nos programmes de collecte à la liste de ses articles. Nous l’ajouterons dès que ce blocage sera levé.',
    checkedAt: OUTLETS_CHECKED_AT,
  },
  {
    id: 'fdesouche',
    name: 'Fdesouche',
    reason:
      "Agrégateur de liens, pas un média de source primaire : agréger ses articles compterait deux fois la couverture des médias déjà présents (examen préalable de l'issue #80, flux vérifié le 2026-10-10).",
    publicReason:
      'Fdesouche n’est pas un média : c’est un site qui renvoie vers des articles d’autres médias. Les compter reviendrait à compter deux fois les mêmes articles.',
    checkedAt: OUTLETS_CHECKED_AT,
  },
];

/**
 * The public Outlet shape written to `data/outlets.json`: identity, feeds,
 * the sourced Reach figure (issue #89 — the site build computes the
 * Exposition shares from it) and the image policy (ADR-0046 — the site and
 * the app apply it at render time). Sources, notes and checks stay in this
 * module and on the site, and so does the Image permission record: it is
 * listed nowhere below, on purpose, so a new internal field can never leak.
 */
export function publicOutlets(source: OutletConfig[] = outlets): Outlet[] {
  return source.map(
    ({ id, name, leaning, paywall, site, feeds, reach, imagePolicy }) => ({
      id,
      name,
      leaning,
      paywall,
      site,
      feeds,
      reach,
      imagePolicy,
    }),
  );
}
