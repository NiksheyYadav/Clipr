import type { APIRoute } from 'astro';
import { SITE } from '../config';
export const GET: APIRoute = () => {
  const body = SITE.noindex
    ? 'User-agent: *\nDisallow: /\n' // test deployment: keep it out of search results
    : `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap-index.xml', SITE.url).href}\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
