import type { Outlet } from './index.ts';
import { leaningOrder } from './index.ts';

/**
 * Parse the published Outlets file (`outlets.json`, ADR-0043): the public
 * Outlet shape the pipeline writes from the config, and the one source both
 * the site and the app read the image policy from (ADR-0046). A missing
 * field or a wrong value throws, naming the Outlet and the field: the site
 * build must fail loudly rather than display images under a policy it could
 * not read. There is no fallback to the config, on purpose.
 */
export function parseOutletsFile(raw: unknown): Outlet[] {
  if (!Array.isArray(raw)) throw new Error('outlets.json: not an array');
  return raw.map((entry, index) => {
    const at = `outlets.json[${index}]`;
    if (!isObject(entry)) throw new Error(`${at}: not an object`);
    const id = entry.id;
    if (typeof id !== 'string') throw new Error(`${at}.id: not a string`);
    const fail = (field: string): never => {
      throw new Error(`outlets.json (${id}).${field}: invalid`);
    };
    if (typeof entry.name !== 'string') fail('name');
    if (!leaningOrder.includes(entry.leaning as Outlet['leaning']))
      fail('leaning');
    if (!['none', 'partial', 'full'].includes(entry.paywall as string))
      fail('paywall');
    if (typeof entry.site !== 'string') fail('site');
    if (!isObject(entry.feeds)) fail('feeds');
    if (!isObject(entry.reach) || typeof entry.reach.value !== 'number')
      fail('reach');
    const policy = entry.imagePolicy;
    if (!isObject(policy)) fail('imagePolicy');
    const { display, withdrawn } = policy as Record<string, unknown>;
    if (display !== 'shown' && display !== 'hidden')
      fail('imagePolicy.display');
    if (
      !Array.isArray(withdrawn) ||
      !withdrawn.every((url) => typeof url === 'string')
    )
      fail('imagePolicy.withdrawn');
    return entry as unknown as Outlet;
  });
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value != null && !Array.isArray(value);
}
