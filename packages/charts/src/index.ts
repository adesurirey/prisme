/**
 * Shared chart math and labels for Prisme (web and app): placement logic
 * and French labels, never markup. Pure: no React. `chart-tabs` touches
 * the DOM, so it is a separate subpath (`@prisme/charts/chart-tabs`) the
 * app never imports.
 */
export * from './activity-labels.ts';
export * from './leaning-chart.ts';
export * from './quadrant-chart.ts';
