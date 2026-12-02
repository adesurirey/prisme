/**
 * A Story's age as a relative label, counted from the founding instant
 * (ADR-0026) — the same clock on every sort and every surface, so the
 * label never changes meaning from one place to the next.
 *
 * `formatStoryAge` is the compact form for the cards' meta line:
 * « 5 min », « 1h », « 2j ». Never wider than a few characters and
 * punctuation-free, so it fits beside the media count. Truncated, not
 * rounded: « 1h » means at least an hour; under a minute still reads
 * « 1 min » — no special case, no abbreviation.
 *
 * `formatStoryAgeLong` is the spelled-out form for roomier captions (the
 * web hero): « il y a 5 minutes », « il y a 1 heure », « il y a 2 jours ».
 *
 * A missing, unparseable or future instant renders nothing.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type Unit = 'min' | 'h' | 'j';

function ageParts(
  foundedAt: number | undefined,
  now: number,
): { value: number; unit: Unit } | undefined {
  if (foundedAt === undefined || Number.isNaN(foundedAt)) return undefined;
  const age = now - foundedAt;
  if (age < 0) return undefined;
  if (age < HOUR)
    return { value: Math.max(1, Math.floor(age / MINUTE)), unit: 'min' };
  if (age < DAY) return { value: Math.floor(age / HOUR), unit: 'h' };
  return { value: Math.floor(age / DAY), unit: 'j' };
}

export function formatStoryAge(
  foundedAt: number | undefined,
  now: number = Date.now(),
): string {
  const parts = ageParts(foundedAt, now);
  if (parts === undefined) return '';
  return parts.unit === 'min'
    ? `${parts.value} min`
    : `${parts.value}${parts.unit}`;
}

const LONG_UNIT: Record<Unit, [string, string]> = {
  min: ['minute', 'minutes'],
  h: ['heure', 'heures'],
  j: ['jour', 'jours'],
};

export function formatStoryAgeLong(
  foundedAt: number | undefined,
  now: number = Date.now(),
): string {
  const parts = ageParts(foundedAt, now);
  if (parts === undefined) return '';
  const [one, many] = LONG_UNIT[parts.unit];
  return `il y a ${parts.value} ${parts.value > 1 ? many : one}`;
}
