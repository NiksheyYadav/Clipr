import { describe, expect, it } from 'vitest';
import { buildPayload, collectSitemapUrls, extractLocs, isValidKey, parseArgs, runIndexNow, selectUrls, siteProblems } from '../src/lib/indexnow.mjs';

const KEY = '0123456789abcdef0123456789abcdef';
const SITE = 'https://clipune.com';
const sitemapIndex = '<?xml version="1.0"?><sitemapindex><sitemap><loc>https://clipune.com/sitemap-0.xml</loc></sitemap></sitemapindex>';
const sitemap0 = `<urlset><url><loc>https://clipune.com/</loc></url><url><loc> https://clipune.com/mov-to-mp4/ </loc></url><url><loc>https://clipune.com/a?x=1&amp;y=2</loc></url></urlset>`;
const files: Record<string, string> = { 'sitemap-index.xml': sitemapIndex, 'sitemap-0.xml': sitemap0 };
const readText = (n: string) => files[n] ?? null;

describe('isValidKey', () => {
  it.each([KEY, 'abcDEF12', 'a-b-c-d-e-f-1-2', 'x'.repeat(128)])('accepts %s', (k) => expect(isValidKey(k)).toBe(true));
  it.each(['short12', 'x'.repeat(129), 'has space 12345', 'under_score1234', 'dot.dot.dot.dot', '', undefined, 12345678])('rejects %s', (k) => expect(isValidKey(k as never)).toBe(false));
});

describe('sitemaps', () => {
  it('extracts <loc> values, trims them and decodes XML entities', () => {
    expect(extractLocs(sitemap0)).toEqual(['https://clipune.com/', 'https://clipune.com/mov-to-mp4/', 'https://clipune.com/a?x=1&y=2']);
    expect(extractLocs('nothing')).toEqual([]);
  });
  it('follows a sitemap index to its child files by file name', () => {
    expect(collectSitemapUrls(readText)).toEqual(['https://clipune.com/', 'https://clipune.com/mov-to-mp4/', 'https://clipune.com/a?x=1&y=2']);
  });
  it('accepts a single sitemap without an index, and reports when there is none', () => {
    expect(collectSitemapUrls((n) => (n === 'sitemap-0.xml' ? sitemap0 : null))).toHaveLength(3);
    expect(() => collectSitemapUrls(() => null)).toThrow(/sitemap/i);
  });
});

describe('selectUrls', () => {
  it('keeps only https URLs of this site, once each, in order', () => {
    expect(selectUrls(['https://clipune.com/a/', 'https://clipune.com/a/', 'http://clipune.com/b/', 'https://evil.example/c/', 'not a url', 'https://clipune.com/d/'], SITE))
      .toEqual(['https://clipune.com/a/', 'https://clipune.com/d/']);
  });
  it('never sends more than the 10 000 URLs one request may hold', () => {
    const many = Array.from({ length: 10_050 }, (_, i) => `https://clipune.com/p${i}/`);
    expect(selectUrls(many, SITE)).toHaveLength(10_000);
  });
});

describe('buildPayload', () => {
  it('names the host, the key and where the key file lives', () => {
    expect(buildPayload({ siteUrl: SITE, key: KEY, urls: ['https://clipune.com/'] }))
      .toEqual({ host: 'clipune.com', key: KEY, keyLocation: `https://clipune.com/${KEY}.txt`, urlList: ['https://clipune.com/'] });
  });
});

describe('siteProblems', () => {
  it('has none for a real https site', () => expect(siteProblems({ siteUrl: SITE, key: KEY, noindex: false })).toEqual([]));
  it.each([
    [{ siteUrl: 'http://clipune.com', key: KEY, noindex: false }, /https/],
    [{ siteUrl: 'https://example.com', key: KEY, noindex: false }, /placeholder/],
    [{ siteUrl: SITE, key: 'bad key', noindex: false }, /key/],
    [{ siteUrl: SITE, key: KEY, noindex: true }, /noindex/i],
  ])('flags %j', (input, re) => expect(siteProblems(input).join(' ')).toMatch(re));
});

describe('runIndexNow', () => {
  const base = { siteUrl: SITE, key: KEY, noindex: false, readText };
  const calls: { url: string; init?: { method?: string; body?: string } }[] = [];
  const net = (keyBody: string, postStatus = 200) => async (url: string, init?: { method?: string; body?: string }) => {
    calls.push({ url, init });
    return init?.method === 'POST' ? { status: postStatus, text: async () => '' } : { status: 200, text: async () => keyBody };
  };

  it('is a dry run by default: lists what it would send and touches no network', async () => {
    calls.length = 0;
    const r = await runIndexNow({ ...base, submit: false, fetchFn: net(KEY) });
    expect(r.ok).toBe(true); expect(r.sent).toBe(0); expect(r.urls).toHaveLength(3); expect(calls).toHaveLength(0);
    expect(r.lines.join('\n')).toMatch(/dry run/i);
  });
  it('with --submit, checks the live key file first, then posts the payload once', async () => {
    calls.length = 0;
    const r = await runIndexNow({ ...base, submit: true, fetchFn: net(KEY) });
    expect(r.ok).toBe(true); expect(r.sent).toBe(3);
    expect(calls.map((c) => c.init?.method ?? 'GET')).toEqual(['GET', 'POST']);
    expect(calls[0].url).toBe(`${SITE}/${KEY}.txt`); expect(calls[1].url).toBe('https://api.indexnow.org/indexnow');
    expect(JSON.parse(calls[1].init!.body!)).toMatchObject({ host: 'clipune.com', key: KEY, urlList: expect.any(Array) });
  });
  it('refuses to post when the key file on the live site is missing or different', async () => {
    calls.length = 0;
    const r = await runIndexNow({ ...base, submit: true, fetchFn: net('something else') });
    expect(r.ok).toBe(false); expect(r.sent).toBe(0); expect(calls.some((c) => c.init?.method === 'POST')).toBe(false);
    expect(r.lines.join('\n')).toMatch(/key file/i);
  });
  it('refuses a noindex build or a placeholder site before doing anything', async () => {
    calls.length = 0;
    expect((await runIndexNow({ ...base, noindex: true, submit: true, fetchFn: net(KEY) })).ok).toBe(false);
    expect((await runIndexNow({ ...base, siteUrl: 'https://example.com', submit: true, fetchFn: net(KEY) })).ok).toBe(false);
    expect(calls).toHaveLength(0);
  });
  it.each([[403, /key/i], [422, /host/i], [429, /too many/i]])('explains HTTP %i in plain words', async (status, re) => {
    const r = await runIndexNow({ ...base, submit: true, fetchFn: net(KEY, status) });
    expect(r.ok).toBe(false); expect(r.lines.join('\n')).toMatch(re);
  });
  it('treats 202 as accepted', async () => expect((await runIndexNow({ ...base, submit: true, fetchFn: net(KEY, 202) })).ok).toBe(true));
});

describe('parseArgs', () => {
  it('defaults to a dry run on the dist folder', () => expect(parseArgs([])).toEqual({ submit: false, dist: 'dist' }));
  it('reads --submit and --dist <folder>', () => expect(parseArgs(['--submit', '--dist', 'out'])).toEqual({ submit: true, dist: 'out' }));
  it('rejects a --dist without a folder, with a usage hint', () => {
    expect(() => parseArgs(['--dist'])).toThrow(/--dist/);
    expect(() => parseArgs(['--dist', '--submit'])).toThrow(/--dist/);
  });
  it('rejects unknown options, so a typo like --sumbit can never pass as a harmless dry run', () => expect(() => parseArgs(['--sumbit'])).toThrow(/unknown option.*--sumbit/i));
});
