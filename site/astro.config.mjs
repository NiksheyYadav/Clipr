import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { readFileSync } from 'node:fs';

// The sitemap must use the same address as the canonical links (src/config.ts): site.config.json by default, PUBLIC_SITE_URL to override (test deploys).
const base = JSON.parse(readFileSync(new URL('./site.config.json', import.meta.url), 'utf8'));
const site = process.env.PUBLIC_SITE_URL || base.url;

export default defineConfig({
  site,
  integrations: [sitemap()],
  build: { format: 'directory' },
  vite: {
    // ffmpeg.wasm creates its own worker via `new URL('./worker.js', import.meta.url)`; pre-bundling breaks that.
    optimizeDeps: { exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'] },
    worker: { format: 'es' },
  },
});
