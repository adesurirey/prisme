import type { Story } from '@prisme/domain';
import type { APIRoute } from 'astro';
import { storyStaticPaths } from '../../data';

/**
 * The Story file as the app's data (issue #208, ADR-0044): the sibling of
 * the Story page, /<storyDay>/<slug>.json — the Story file unchanged, no
 * second shape and no trimming, so the app types it with @prisme/domain
 * like the Edition (ADR-0043). It comes out of the same build and the same
 * path set as the HTML page, so the two never disagree about a Story, and
 * it holds nothing the page does not render (ADR-0003).
 */
export const getStaticPaths = storyStaticPaths;

export const GET: APIRoute = ({ props }) => {
  const { story } = props as { story: Story };
  return new Response(JSON.stringify(story), {
    headers: { 'Content-Type': 'application/json' },
  });
};
