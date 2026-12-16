import { DAY_MS, PARIS_TZ } from '@prisme/domain';

/**
 * An Article's publication date, as shown in its row (issue #27), computed
 * at build time. Relative wording for today and yesterday — "21:11" (bare
 * clock: the row already reads as "just now"), "hier à 21:11" — absolute
 * date otherwise: "7 oct., 14:32". Paris clock, never the build host's
 * timezone, and days are compared by their formatted Paris date so a UTC
 * CI host cannot mislabel today/yesterday near midnight. Until #265 the
 * whole static site is rebuilt hourly (ADR-0004), so a relative label
 * self-corrects on the next build — it can never go more than an hour
 * stale. A Frozen page cached for a day (ADR-0004) breaks that bound. An empty or
 * unparseable date renders as nothing.
 */
const clock = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: PARIS_TZ,
});
const day = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  timeZone: PARIS_TZ,
});

export function formatArticleDate(publishedAt: string): string {
  const date = new Date(publishedAt);
  if (Number.isNaN(date.getTime())) return '';
  const { today, yesterday } = parisDayPosition(date);
  if (today) return clock.format(date);
  if (yesterday) return `hier à ${clock.format(date)}`;
  return `${day.format(date)}, ${clock.format(date)}`;
}

/** Today/yesterday, compared by formatted Paris date so a UTC build host
 * cannot mislabel the day boundary near midnight. */
function parisDayPosition(date: Date): {
  today: boolean;
  yesterday: boolean;
} {
  const now = new Date();
  const key = (d: Date) => day.format(d);
  return {
    today: key(date) === key(now),
    yesterday: key(date) === key(new Date(now.getTime() - DAY_MS)),
  };
}
