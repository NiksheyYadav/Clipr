import type { APIRoute } from 'astro';
import { SITE } from '../config';
// AdSense requires ads.txt at the site root. Empty (comment only) until PUBLIC_ADSENSE_CLIENT is set.
export const GET: APIRoute = () => {
  const pub = SITE.adsenseClient.replace(/^ca-/, '');
  const body = pub ? `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n` : '# ads.txt: set PUBLIC_ADSENSE_CLIENT to publish your AdSense line\n';
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
