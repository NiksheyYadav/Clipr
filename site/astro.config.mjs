import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// PUBLIC_SITE_URL must be the real production URL (canonical links, sitemap).
const site = process.env.PUBLIC_SITE_URL || 'https://example.com';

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
