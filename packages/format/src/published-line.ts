/**
 * The Story page's « Publié … mis à jour … » line, shared by the web page
 * and the app. Bare day marker stated once when both stamps share a day
 * ("Publié hier à 12h01, mis à jour à 18h45"); each half carries its own
 * marker across days ("Publié hier à 23h11, mis à jour aujourd’hui à
 * 09h00"). The shared marker is the published stamp's, so it reads
 * « aujourd’hui » only when that day is actually today. « Mis à jour » is
 * the newest Article's publication, never earlier than the Story's own
 * creation.
 */
import { dayStamp, parisDayLabel, parisTime } from './story-date.ts';

export function publishedLine(
  createdAt: string,
  newestPublishedAt: string | undefined,
): string {
  const published = new Date(createdAt);
  const updated = new Date(
    Math.max(
      newestPublishedAt ? new Date(newestPublishedAt).getTime() : 0,
      published.getTime(),
    ),
  );
  // Same day (same minute included): the day marker is stated once, up
  // front and then not repeated.
  const sameDay = parisDayLabel(published) === parisDayLabel(updated);
  const sameMinute = dayStamp(published) === dayStamp(updated);
  return sameMinute
    ? `Publié ${dayStamp(published)}`
    : sameDay
      ? `Publié ${dayStamp(published)}\u2003mis à jour à ${parisTime(updated)}`
      : `Publié ${dayStamp(published)}\u2003mis à jour ${dayStamp(updated)}`;
}
