import { logoLookup } from '@prisme/charts';

/**
 * The lookup the chart components use, straight from the manifest: the
 * logo directory is the manifest, so capture it here once instead of
 * repeating the glob in every component. Only call from Vite-processed
 * code (the `.astro` components); `?url` keeps SVGs as separate assets so
 * plates hotlink one cached file.
 */
export function outletLogoLookup(): (id: string) => string | undefined {
  // './assets/…' is relative to THIS file (web/src/), not to the caller —
  // the components live one directory deeper, which bit once already.
  const assets = import.meta.glob('./assets/outlets/*.{svg,png}', {
    eager: true,
    query: '?url',
    import: 'default',
  }) as Record<string, string>;
  return logoLookup(assets);
}
