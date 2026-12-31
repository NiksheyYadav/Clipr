// IndexNow helpers (https://www.indexnow.org). Plain .mjs so both the CLI (scripts/indexnow.mjs) and the Astro code can import it.
// The key is NOT a secret: it only proves, by being served at /<key>.txt, that the submitter controls the site.

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const MAX_URLS = 10_000; // one request may hold at most this many URLs

export const isValidKey = (k) => typeof k === 'string' && /^[A-Za-z0-9-]{8,128}$/.test(k);

const decodeXml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** All <loc> values of a sitemap or sitemap index. */
export function extractLocs(xml) {
  return [...String(xml).matchAll(/<loc>\s*([^<]*?)\s*<\/loc>/g)].map((m) => decodeXml(m[1])).filter(Boolean);
}

/** `readText(fileName)` returns a built sitemap file's text, or null when it does not exist. */
export function collectSitemapUrls(readText) {
  const index = readText('sitemap-index.xml');
  if (index !== null) {
    return extractLocs(index).flatMap((loc) => {
      const name = loc.split('/').pop();
      const text = readText(name);
      if (text === null) throw new Error(`The sitemap index lists ${name}, but that file was not found next to it.`);
      return extractLocs(text);
    });
  }
  const single = readText('sitemap-0.xml') ?? readText('sitemap.xml');
  if (single === null) throw new Error('No sitemap found. Build the site first (npm run build).');
  return extractLocs(single);
}

/** https URLs of this site only, each once, in order, capped at what one request may hold. */
export function selectUrls(urls, siteUrl) {
  const origin = new URL(siteUrl).origin;
  const seen = new Set();
  const out = [];
  for (const u of urls) {
    let parsed;
    try { parsed = new URL(u); } catch { continue; }
    if (parsed.protocol !== 'https:' || parsed.origin !== origin || seen.has(u)) continue;
    seen.add(u);
    out.push(u);
    if (out.length === MAX_URLS) break;
  }
  return out;
}

export function buildPayload({ siteUrl, key, urls }) {
  const { host, origin } = new URL(siteUrl);
  return { host, key, keyLocation: `${origin}/${key}.txt`, urlList: urls };
}

/** Reasons not to submit anything. Empty list = fine. */
export function siteProblems({ siteUrl, key, noindex }) {
  const problems = [];
  if (!/^https:\/\//.test(siteUrl)) problems.push(`The site URL must be https:// (it is ${siteUrl}).`);
  else if (/example\.(com|org)/.test(siteUrl)) problems.push(`The site URL is a placeholder (${siteUrl}).`);
  if (!isValidKey(key)) problems.push('The IndexNow key is invalid: use 8 to 128 letters, digits or dashes.');
  if (noindex) problems.push('PUBLIC_NOINDEX=1 is set: this is a test build, and test sites must not be submitted to search engines.');
  return problems;
}

const HTTP_HELP = {
  400: 'IndexNow said the request was badly formed (HTTP 400).',
  403: 'IndexNow rejected the key (HTTP 403): the key file it fetched did not match.',
  422: 'IndexNow said the URLs do not belong to the host, or the key does not match the site (HTTP 422).',
  429: 'Too many requests (HTTP 429): IndexNow is rate limiting you. Wait and try again later.',
};

/**
 * Dry run unless `submit` is true. `fetchFn` is the network (injected so this can be tested); `readText` reads the built sitemap files.
 * Returns { ok, sent, urls, lines } where lines is what the CLI prints.
 */
export async function runIndexNow({ siteUrl, key, noindex, submit, readText, fetchFn, endpoint = INDEXNOW_ENDPOINT }) {
  const fail = (...lines) => ({ ok: false, sent: 0, urls: [], lines });
  const problems = siteProblems({ siteUrl, key, noindex });
  if (problems.length) return fail(...problems.map((p) => `✗ ${p}`));

  let urls;
  try { urls = selectUrls(collectSitemapUrls(readText), siteUrl); } catch (e) { return fail(`✗ ${e.message}`); }
  if (!urls.length) return fail(`✗ The sitemap has no ${new URL(siteUrl).origin} URLs to send.`);

  const lines = [`Found ${urls.length} URLs for ${new URL(siteUrl).host}.`];
  if (!submit) {
    lines.push('Dry run: nothing was sent. First URLs:', ...urls.slice(0, 5).map((u) => `  ${u}`), 'Run again with --submit after the site is live.');
    return { ok: true, sent: 0, urls, lines };
  }

  const keyUrl = `${new URL(siteUrl).origin}/${key}.txt`;
  try {
    const res = await fetchFn(keyUrl);
    const body = (await res.text()).trim();
    if (res.status !== 200 || body !== key) return { ok: false, sent: 0, urls, lines: [...lines, `✗ The key file at ${keyUrl} is missing or does not match (HTTP ${res.status}). Deploy the site first.`] };
  } catch (e) {
    return { ok: false, sent: 0, urls, lines: [...lines, `✗ Could not reach ${keyUrl}: ${e.message}`] };
  }

  try {
    const res = await fetchFn(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(buildPayload({ siteUrl, key, urls })) });
    if (res.status === 200 || res.status === 202) return { ok: true, sent: urls.length, urls, lines: [...lines, `✓ Sent ${urls.length} URLs to IndexNow (HTTP ${res.status}).`] };
    return { ok: false, sent: 0, urls, lines: [...lines, `✗ ${HTTP_HELP[res.status] ?? `IndexNow answered HTTP ${res.status}.`}`] };
  } catch (e) {
    return { ok: false, sent: 0, urls, lines: [...lines, `✗ Could not reach IndexNow: ${e.message}`] };
  }
}

/** Command-line options of scripts/indexnow.mjs. Unknown options are an error: a typo such as --sumbit must never look like a successful dry run. */
export function parseArgs(argv) {
  const out = { submit: false, dist: 'dist' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--submit') out.submit = true;
    else if (a === '--dist') {
      const v = argv[++i];
      if (!v || v.startsWith('--')) throw new Error('--dist needs a folder, for example: npm run indexnow -- --dist dist');
      out.dist = v;
    } else throw new Error(`Unknown option ${a}. Use --submit and/or --dist <folder>.`);
  }
  return out;
}
