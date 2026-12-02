/**
 * Keeps the index cards' age fresh. The static HTML carries each Story's
 * age as of the last build (StoryCard's `<time data-story-age>`), but an
 * hourly build — plus any cache in front of it — can leave « 5 min » up to
 * an hour stale by the time it is read. On load, and when the page comes
 * back from the back/forward cache, this rewrites every label from its
 * `datetime`: the same `formatStoryAge` the app uses, so web and app read
 * alike (`data-story-age="long"` picks the spelled-out form the hero
 * uses). Without JavaScript the build-time label stays.
 */
import { formatStoryAge, formatStoryAgeLong } from '@prisme/domain';

export function refreshStoryAges(doc: Document, now = Date.now()): void {
  for (const el of doc.querySelectorAll<HTMLTimeElement>(
    'time[data-story-age]',
  )) {
    const format =
      el.dataset.storyAge === 'long' ? formatStoryAgeLong : formatStoryAge;
    const label = format(Date.parse(el.dateTime), now);
    if (label !== '') el.textContent = label;
  }
}

export function installStoryAges(doc: Document, win: Window): void {
  refreshStoryAges(doc);
  win.addEventListener('pageshow', (event) => {
    if (event.persisted) refreshStoryAges(doc);
  });
}
