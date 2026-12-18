# Video tools site (ad-supported, runs in the browser)

Free video/audio tools (video to MP3, compress, convert, trim, video to GIF) built with [Astro](https://astro.build) and
FFmpeg compiled to WebAssembly. **Files never leave the visitor's device**: there is no server, no database and no upload.
This is a separate product from the Clipr CLI. Do not link the two (see ADR-003).

## Develop

```bash
cd site
npm install
npm run dev          # http://localhost:4321  (the converter loads from the jsDelivr CDN)
npm test             # unit tests for the ffmpeg argument builders
npm run e2e          # real ffmpeg.wasm in headless Chromium, checks every tool's output with ffprobe
                     # needs ffmpeg/ffprobe on PATH; set CHROMIUM_PATH=/path/to/chromium if Playwright's browser isn't installed
```

## Configuration (environment variables, set in Cloudflare Pages)

| Variable | Required | Meaning |
|---|---|---|
| `PUBLIC_SITE_URL` | yes | Real address, e.g. `https://yourdomain.com` (canonical links, sitemap) |
| `PUBLIC_CONTACT_EMAIL` | yes | Shown on the privacy, terms and contact pages. A real address you read |
| `PUBLIC_SITE_NAME` | no | Brand name (default `FreeVideoKit`: change it) |
| `PUBLIC_ADSENSE_CLIENT` | later | `ca-pub-…`. Ads stay completely off while empty |
| `PUBLIC_ADSENSE_SLOT` | later | The ad unit id for the in-content slot |
| `PUBLIC_CONSENT_MODE` | no | `google` (default: Google's certified consent message) or `banner` (site shows its own banner and loads ads only after "Allow") |
| `PUBLIC_FFMPEG_BASE` | no | Where the ffmpeg core is loaded from (default: jsDelivr, pinned version + SHA-384) |

`npm run build:prod` refuses to build while `PUBLIC_SITE_URL` or `PUBLIC_CONTACT_EMAIL` are placeholders.

## Deploy on Cloudflare Pages (free plan allows commercial use)

1. Cloudflare dashboard → Workers & Pages → Create → Pages → connect the GitHub repo.
2. Root directory `site`, build command `npm run build:prod`, output directory `dist`, environment variable `NODE_VERSION=22`.
3. Add the variables above, deploy, then attach your custom domain.

The ffmpeg wasm (~32 MB) is **not** in the build: Cloudflare Pages rejects files over 25 MiB, so it is loaded from a CDN and
verified against a pinned SHA-384 before use (`src/config.ts`). If you bump `@ffmpeg/core`, update the version in the URL *and* both hashes
(commands in `.10x/adrs/004-...`).

## Launch checklist

- [ ] Brand name + domain chosen; `PUBLIC_*` variables set; contact email is real and monitored
- [ ] Read `/privacy`, `/terms`, `/licenses` once and have them reviewed (GPL notice for the FFmpeg build: see ADR-003 notes)
- [ ] Test on a real phone and in Safari/Firefox (memory limits differ; the 500 MB cap is a guess to tune)
- [ ] Add the site to Google Search Console, submit `/sitemap-index.xml`
- [ ] Wait until the site has real content and some visitors, then apply for AdSense; they review policy pages, originality and navigation
- [ ] After approval: set `PUBLIC_ADSENSE_CLIENT` + `PUBLIC_ADSENSE_SLOT`, redeploy, check `/ads.txt`
- [ ] In AdSense turn on **Privacy & messaging** (Google's certified consent message) for EEA/UK/Switzerland visitors
- [ ] Keep ads away from the Process/Download buttons (accidental clicks violate AdSense policy: the one slot is below the tool)

## Adding a tool

1. Add the ffmpeg arguments builder to `src/lib/tools.ts` with unit tests.
2. Add its page copy/options to `src/data/tools.ts` (a page is generated automatically).
3. Add a case to `e2e/run.mjs` that checks the real output with ffprobe.

## Limits to know

- First use downloads ~32 MB (cached afterwards). Single-threaded ffmpeg: a few minutes of video can take minutes to compress.
- Very large files can run out of browser memory (warning at 150 MB, hard stop at 500 MB, see `LIMITS`).
- No server-side fallback by design.
