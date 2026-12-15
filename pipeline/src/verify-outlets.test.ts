import { outlets } from '@prisme/domain';
import { describe, expect, it } from 'vitest';
import { imageReports } from './verify-outlets.ts';

const feed = (outletId: string, items: number, withImage: number) => ({
  outletId,
  kind: 'latest' as const,
  url: `https://${outletId}.example/rss`,
  status: 200,
  items,
  withImage,
  oldest: '',
  newest: '',
  spanHours: null,
});

describe('pnpm verify image lines', () => {
  const base = outlets[0]!;
  const dated = {
    ...outlets[1]!,
    imagePermission: { status: 'requested' as const, date: '2026-12-15' },
  };

  it('prints each Outlet’s permission status next to its feed image presence', () => {
    const reports = imageReports(
      [base, dated],
      [feed(base.id, 20, 20), feed(dated.id, 10, 4), feed(dated.id, 10, 0)],
    );
    expect(reports).toEqual([
      {
        outletId: base.id,
        feedImages: '20/20',
        permission: 'not-asked',
        display: 'shown',
      },
      {
        outletId: dated.id,
        feedImages: '4/20',
        permission: 'requested',
        permissionDate: '2026-12-15',
        display: 'shown',
      },
    ]);
  });

  it('says so when an Outlet’s feeds returned nothing, and lists every Outlet', () => {
    const [report] = imageReports([base], [feed(base.id, 0, 0)]);
    expect(report!.feedImages).toBe('no items');
    expect(imageReports(outlets, [])).toHaveLength(outlets.length);
  });
});
