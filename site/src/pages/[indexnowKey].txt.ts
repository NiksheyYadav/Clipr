// Serves /<key>.txt: the file IndexNow fetches to confirm that whoever submits URLs controls this site. The key is public by design.
import { SITE } from '../config';
import { isValidKey } from '../lib/indexnow.mjs';

export function getStaticPaths() {
  if (!isValidKey(SITE.indexnowKey)) throw new Error('The IndexNow key must be 8 to 128 letters, digits or dashes (site.config.json: indexnowKey, or PUBLIC_INDEXNOW_KEY).');
  return [{ params: { indexnowKey: SITE.indexnowKey } }];
}

export const GET = () => new Response(SITE.indexnowKey, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
