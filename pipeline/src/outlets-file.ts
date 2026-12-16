import { writeFile } from 'node:fs/promises';
import { publicOutlets } from '@prisme/domain';

/**
 * Writes `outlets.json` (ADR-0049): the public Outlet shape, from the
 * config, and nothing else. Both the site and the app read their Outlets
 * and their image policy from this file (ADR-0046), so it is the line
 * the internal Image permission record must never cross.
 */
export async function writeOutletsFile(dataDir: URL): Promise<void> {
  await writeFile(
    new URL('outlets.json', dataDir),
    `${JSON.stringify(publicOutlets(), null, 2)}\n`,
  );
}
