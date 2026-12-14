import type { Story } from '@prisme/domain';
import { storyOverview } from '@prisme/domain';
import type { APIRoute } from 'astro';
import { loadOutlets, storyStaticPaths } from '../../data';
import { renderShareCard } from '../../share-card';

/**
 * The Story's Share card (ADR-0046): /<storyDay>/<slug>.png, the image its
 * page declares to link previews and search instead of any Outlet photo.
 * Prisme's data only — title and Coverage — rasterized at build time
 * (share-card.ts). The same path set as the page and its JSON
 * (storyStaticPaths, ADR-0044), so pruned and merged Stories leave no
 * orphan card.
 */
export const getStaticPaths = storyStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const { story } = props as { story: Story };
  const outlets = await loadOutlets();
  const png = await renderShareCard({
    title: story.title,
    overview: storyOverview(story, new Map(outlets.map((o) => [o.id, o]))),
    totalOutlets: outlets.length,
  });
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
