/**
 * Every build-time date shown in the UI is a Paris clock date/time, never
 * the build host's timezone (CI builds in UTC, which shifted the edition
 * title and "Mis à jour le" by two hours). All formatters go through here so
 * `timeZone: 'Europe/Paris'` is pinned in one place — same rule as
 * article-date.ts.
 */
import { PARIS_TZ } from '@prisme/domain';

export function formatParisDate(
  date: Date,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat('fr-FR', {
    ...options,
    timeZone: PARIS_TZ,
  }).format(date);
}
