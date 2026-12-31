import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const base = JSON.parse(readFileSync(new URL('../site.config.json', import.meta.url), 'utf8'));
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe('astro.config site URL (drives the sitemap)', () => {
  it('defaults to the URL in site.config.json, the same one the canonical links use, never to example.com', async () => {
    vi.stubEnv('PUBLIC_SITE_URL', '');
    vi.resetModules();
    const cfg = (await import('../astro.config.mjs')).default;
    expect(cfg.site).toBe(base.url);
  });
  it('lets PUBLIC_SITE_URL override it (test deploys)', async () => {
    vi.stubEnv('PUBLIC_SITE_URL', 'https://test.pages.dev');
    vi.resetModules();
    expect((await import('../astro.config.mjs')).default.site).toBe('https://test.pages.dev');
  });
});
