// Site settings. Defaults: site.config.json. Overrides and secrets-free options: environment variables (see site/README.md).
import base from '../site.config.json';

export const SITE = {
  // Defaults live in site.config.json (also read by scripts/check-launch.mjs); environment variables override them.
  name: import.meta.env.PUBLIC_SITE_NAME ?? base.name,
  url: import.meta.env.PUBLIC_SITE_URL ?? base.url,
  contactEmail: import.meta.env.PUBLIC_CONTACT_EMAIL ?? base.contactEmail,
  // IndexNow key (public by design: it is served at /<key>.txt). Used by scripts/indexnow.mjs.
  indexnowKey: import.meta.env.PUBLIC_INDEXNOW_KEY ?? base.indexnowKey,
  tagline: 'Free online video & audio tools that run in your browser. Your files never leave your device.',
  // AdSense publisher id, like "ca-pub-1234567890123456". Ads stay off while this is empty.
  adsenseClient: import.meta.env.PUBLIC_ADSENSE_CLIENT ?? '',
  // Cloudflare Web Analytics site token. The analytics script is only added while this is set.
  cfAnalyticsToken: import.meta.env.PUBLIC_CF_ANALYTICS_TOKEN ?? '',
  // Set PUBLIC_NOINDEX=1 on test deployments (for example *.pages.dev) so search engines ignore them.
  noindex: import.meta.env.PUBLIC_NOINDEX === '1',
  year: new Date().getFullYear(),
};

// ffmpeg core is ~32 MB: bigger than Cloudflare Pages' 25 MiB per-file limit, so it is loaded from a CDN
// (override PUBLIC_FFMPEG_BASE to self-host elsewhere, e.g. tests serve a local copy) and verified by hash.
export const FFMPEG = {
  base: import.meta.env.PUBLIC_FFMPEG_BASE ?? 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm',
  sha384: {
    js: 'sha384-9KlAmgHu5wDqdgQvFhQGZOtKdCwGcMppDhM/kBkUpZ5LS7KGuAHbE+NgtJQEf84i',
    wasm: 'sha384-U1VDhkPYrM3wTCT4/vjSpSsKqG/UjljYrYCI4hBSJ02svbCkxuCi6U6u/peg5vpW',
  },
};

// Browsers run out of wasm memory on very large inputs; warn early, block above the hard cap.
export const LIMITS = { warnMB: 150, maxMB: 500 };
