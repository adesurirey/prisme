import type { CoverageGroup, CoverageReading } from '@prisme/domain';
import {
  coverageLabel,
  coverageOrder,
  coverageReading,
  dominantSegment,
  LEANING_LABELS,
  mediaCount,
} from '@prisme/domain';
import type { CSSProperties } from 'react';

/**
 * Coverage as a meta line: one compact tri-color micro-bar followed by the
 * counted Outlets ("42 % centre · 7 médias" on sm: and up; small screens keep
 * only the "7 médias" count, the bar speaks for itself — the room goes to
 * the founding time; the toggle swaps the rate and the dominant group to
 * the Exposition reading). The same element on the Edition index
 * cards and the Story page header.
 *
 * The bar is ONE element with TWO readings (issue #89, ADR-0016): segment
 * widths default to Couverture (distinct Outlets per group, `--cov`) and
 * also carry the Reach-weighted Exposition share (`--exp` custom property
 * plus a `data-exposure` attribute — issue #88's `exposureShares()`). The
 * navbar toggle (Base.astro) flips the site-wide mode, and pure CSS picks
 * which scale drives `flex-grow` — no hydration, no per-card script. The
 * static aria-label keeps describing the Couverture: the default meaning
 * never silently changes. No tooltips (they never worked on mobile).
 */
export default function CoverageMeta({
  counts,
  shares,
  reporting,
  totalOutlets,
  className = '',
  /** Bar width in px — 48 on the cards, wider where the header has room. */
  barWidth = 48,
  /**
   * Show the « taux % bord » on every screen size — the Story page
   * header has room; the index cards hide it under sm:.
   */
  fullText = false,
}: {
  counts: Record<CoverageGroup, number>;
  /** Exposition shares per group (issue #88) — the toggle's other scale. */
  shares: Record<CoverageGroup, number>;
  /** Distinct Outlets on the Story, editorials included. */
  reporting: number;
  /** Outlets in the config. */
  totalOutlets: number;
  className?: string;
  barWidth?: number;
  fullText?: boolean;
}) {
  // Both readings render at once: CSS shows the one <html data-mode>
  // picks. The leader is the "46 % droite" of each (@prisme/domain).
  const couverture = coverageReading(counts, shares, 'coverage');
  const exposition = coverageReading(counts, shares, 'exposure');
  const { covered } = couverture;
  // Under sm: the whole text wrapper goes (important: global.css's
  // unlayered mode rules would otherwise win): an empty wrapper would
  // still take a flex gap and push the count away from the bar.
  const narrowHide = fullText ? '' : 'max-sm:hidden!';
  return (
    <span
      className={`inline-flex flex-wrap items-center gap-x-[1em] gap-y-0.5 ${className}`}
      role="img"
      aria-label={coverageLabel(counts, reporting, totalOutlets)}
    >
      {covered && (
        <span
          aria-hidden="true"
          className="coverage-bar inline-flex h-1.5 shrink-0 gap-px overflow-hidden rounded-full bg-line"
          style={{ width: barWidth }}
        >
          {coverageOrder.map(
            (l) =>
              counts[l] > 0 && (
                <span
                  key={l}
                  data-group={l}
                  data-exposure={shares[l]}
                  className="coverage-seg h-full"
                  style={
                    {
                      '--cov': counts[l],
                      '--exp': shares[l],
                      flexBasis: 0,
                      background: `var(--${l})`,
                    } as CSSProperties
                  }
                />
              ),
          )}
        </span>
      )}
      {/* One text per reading, swapped by pure CSS off <html data-mode> —
          the same mechanism that flips the bar widths (global.css), no
          hydration. The « taux % bord » shows from sm: up (everywhere with
          fullText); under sm: the bar alone speaks for it. The média count sits in its own span,
          separated by the parent's gap — no separator glyph. Hierarchy as
          in the Story page's décompte legend: the rate reads in the
          default ink, the card title's color; the count in text-muted,
          the dates' color. */}
      {covered ? (
        <>
          <Leader
            reading={couverture}
            className={`mode-text-cov ${narrowHide}`}
          />
          <Leader
            reading={exposition}
            className={`mode-text-exp ${narrowHide}`}
          />
          <span className="whitespace-nowrap text-muted">
            {mediaCount(reporting)}
          </span>
        </>
      ) : (
        <span className="whitespace-nowrap">{mediaCount(0)}</span>
      )}
    </span>
  );
}

/** A reading's leading group and its rate — « 46 % droite », in ink. */
function Leader({
  reading,
  className,
}: {
  reading: CoverageReading;
  className: string;
}) {
  const leader = dominantSegment(reading);
  if (leader == null) return null;
  return (
    <span className={`whitespace-nowrap ${className}`}>
      <span>
        <span className="text-ink">
          {leader.percent}
          {'\u202F'}%{' '}
        </span>
        <span className="text-ink">
          {LEANING_LABELS[leader.group].toLowerCase()}
        </span>
      </span>
    </span>
  );
}
