// Tells Bing, Yandex, Naver, Seznam and Yep (not Google) which pages exist, via IndexNow. See site/README.md.
//   npm run build && npm run indexnow                  -> dry run: lists what would be sent, sends nothing
//   npm run build && npm run indexnow -- --submit      -> sends it (only after the site is live and serves /<key>.txt)
// Options: --dist <folder> (default: dist). Reads PUBLIC_SITE_URL, PUBLIC_INDEXNOW_KEY, PUBLIC_NOINDEX like the build does.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs, runIndexNow } from '../src/lib/indexnow.mjs';

const base = JSON.parse(readFileSync(new URL('../site.config.json', import.meta.url), 'utf8'));
let options;
try { options = parseArgs(process.argv.slice(2)); } catch (e) { console.error(`✗ ${e.message}`); process.exit(2); }
const { dist, submit } = options;
const readText = (name) => (existsSync(join(dist, name)) ? readFileSync(join(dist, name), 'utf8') : null);

const result = await runIndexNow({
  siteUrl: process.env.PUBLIC_SITE_URL || base.url,
  key: process.env.PUBLIC_INDEXNOW_KEY || base.indexnowKey,
  noindex: process.env.PUBLIC_NOINDEX === '1',
  submit,
  readText,
  fetchFn: fetch,
});
console.log(result.lines.join('\n'));
process.exit(result.ok ? 0 : 1);
