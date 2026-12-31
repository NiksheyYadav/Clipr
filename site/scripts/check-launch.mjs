// Run by `npm run build:prod` (the Cloudflare Pages build command). Stops a production build that still has placeholders.
import { readFileSync } from 'node:fs';
import { isValidKey } from '../src/lib/indexnow.mjs';
const base = JSON.parse(readFileSync(new URL('../site.config.json', import.meta.url), 'utf8'));
const url = process.env.PUBLIC_SITE_URL || base.url;
const email = process.env.PUBLIC_CONTACT_EMAIL || base.contactEmail;
const problems = [];
if (!/^https:\/\//.test(url) || /example\.(com|org)/.test(url)) problems.push(`site URL is not a real https:// address (${url})`);
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || /example\.(com|org)/.test(email)) problems.push(`contact email is a placeholder (${email})`);
const key = process.env.PUBLIC_INDEXNOW_KEY || base.indexnowKey;
if (!isValidKey(key)) problems.push('IndexNow key is missing or invalid (8 to 128 letters, digits or dashes): see site.config.json');
if (process.env.PUBLIC_NOINDEX === '1') console.warn('Note: PUBLIC_NOINDEX=1 is set, so this build tells search engines NOT to index it (fine for a test deploy, wrong for launch).');
if (process.env.PUBLIC_FFMPEG_BASE && !/^https:\/\//.test(process.env.PUBLIC_FFMPEG_BASE)) problems.push('PUBLIC_FFMPEG_BASE must be an https:// CDN URL in production (files over 25 MiB cannot be hosted on Cloudflare Pages)');
if (problems.length) { console.error('\nLaunch check failed:\n - ' + problems.join('\n - ') + '\n'); process.exit(1); }
console.log('Launch check passed.');
