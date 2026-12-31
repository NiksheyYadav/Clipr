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

## Configuration

Defaults (brand name, site URL, contact email) live in `site.config.json`. Environment variables override them (set them in Cloudflare Pages):

| Variable | Needed | Meaning |
|---|---|---|
| `PUBLIC_SITE_URL` | for test deploys | Address of this deployment (canonical links, sitemap). Default `https://clipune.com` |
| `PUBLIC_NOINDEX` | test deploys | `1` = tell search engines NOT to index (adds noindex, robots `Disallow: /`, turns analytics off). Use on `*.pages.dev` |
| `PUBLIC_SITE_NAME`, `PUBLIC_CONTACT_EMAIL` | no | Override the brand / public contact email |
| `PUBLIC_CF_ANALYTICS_TOKEN` | optional | Cloudflare Web Analytics site token. Adds the analytics script and the "Analytics" section of the privacy page |
| `PUBLIC_ADSENSE_CLIENT` | later | `ca-pub-…`. Ads stay completely off while empty |
| `PUBLIC_ADSENSE_SLOT` | later | The ad unit id for the in-content slot |
| `PUBLIC_CONSENT_MODE` | no | `google` (default: Google's certified consent message) or `banner` (own banner; ads load only after "Allow") |
| `PUBLIC_INDEXNOW_KEY` | no | Overrides `indexnowKey` from `site.config.json` (see IndexNow below). The key is public by design |
| `PUBLIC_FFMPEG_BASE` | no | Where the ffmpeg core is loaded from (default: jsDelivr, pinned version + SHA-384) |

`npm run build:prod` refuses to build if the site URL is not a real `https://` address or the contact email is a placeholder.

## Deploy on Cloudflare Pages (free plan allows commercial use)

1. Cloudflare dashboard → Workers & Pages → Create → Pages → connect the GitHub repo.
2. Root directory `site`, build command `npm run build:prod`, output directory `dist`, environment variable `NODE_VERSION=22`.
3. **First deploy as a test** on the free `*.pages.dev` address with `PUBLIC_NOINDEX=1` and `PUBLIC_SITE_URL=https://<your-project>.pages.dev`. Click through every tool with a real video, on a phone too.
4. When happy, buy the domain, attach it to the Pages project, **remove** `PUBLIC_NOINDEX`, set `PUBLIC_SITE_URL=https://clipune.com`, redeploy.
5. Optional analytics: Cloudflare dashboard → Analytics & Logs → Web Analytics → add the site → copy the token into `PUBLIC_CF_ANALYTICS_TOKEN` (production only) and redeploy.

The ffmpeg wasm (~32 MB) is **not** in the build: Cloudflare Pages rejects files over 25 MiB, so it is loaded from a CDN and
verified against a pinned SHA-384 before use (`src/config.ts`). If you bump `@ffmpeg/core`, update the version in the URL *and* both hashes
(commands in `.10x/adrs/004-...`).

## Tools

Video to MP3, Compress, Compress to a target size, Convert, MOV to MP4, MKV to MP4, Trim, Video to GIF, Resize, Audio converter. Three of them (MOV to MP4, MKV to MP4, target size) first look inside the file (`ffmpeg -i`, parsed by `parseProbe`) and then choose what to copy and what to re-encode. They are separate pages because they behave differently and have their own text; do not add more "X to Y" pages unless they do too (ADR-006).

## IndexNow (tell Bing and friends about new pages)

IndexNow reaches Bing, Yandex, Naver, Seznam and Yep. **Google does not use it**: for Google, submit the sitemap in Search Console. It cannot make indexing fast, it only tells those engines the pages exist.

1. The key lives in `site.config.json` (`indexnowKey`). It is public on purpose: the site serves it at `/<key>.txt`, which is how IndexNow checks you own the site.
2. After a production deploy: `npm run build && npm run indexnow` is a **dry run** (lists the URLs, sends nothing).
3. When the site is live: `npm run indexnow -- --submit`. It first checks that `https://<your domain>/<key>.txt` really returns the key, then sends the sitemap URLs once.
4. It refuses `PUBLIC_NOINDEX=1` builds, non-https and placeholder sites. Nothing is ever sent by the build or by CI. Run it again after you add pages.

## Affiliate links (prepared, none live)

No affiliate link is on the site. The places are ready:

- **Guides:** set `affiliate: true` on a guide in `src/data/guides.ts`. A one-line disclosure then appears above the article, before any link. Put `rel="sponsored noopener"` on its affiliate links (a test fails if a guide has sponsored links but is not flagged).
- **After a tool result:** add an entry for that tool in `src/data/next-steps.ts` (it is empty). It appears *under* the Download button with an "Affiliate link" label and the disclosure; links are `rel="sponsored noopener noreferrer"`. Invalid entries (not https, empty text) are never shown.
- The privacy page gets an "Affiliate links" section automatically as soon as any guide or next step is an affiliate one.
- Check the affiliate programme's own rules, and keep ad placements away from the Download button (AdSense forbids placements that cause accidental clicks).

## Launch checklist

- [x] Brand name (Clipune) and contact email (hello@nikshey.xyz) are set in `site.config.json`
- [ ] Domain bought (check the registrar; RDAP showed clipune.com/.net/.app/.io/.in as unregistered on 2026-12-29), attached to Pages, `PUBLIC_*` variables set
- [ ] Read `/privacy`, `/terms`, `/licenses` once and have them reviewed (GPL notice for the FFmpeg build: see ADR-003 notes)
- [ ] Test on a real phone and in Safari/Firefox (memory limits differ; the 500 MB cap is a guess to tune)
- [ ] Add the site to Google Search Console, submit `/sitemap-index.xml`
- [ ] Review and expand the 14 guides (the new ones are short first drafts of ~200-260 words; add your own examples and screenshots). Wait for the pages to be indexed and some visitors, then apply for AdSense; they review policy pages, originality and navigation
- [ ] After approval: set `PUBLIC_ADSENSE_CLIENT` + `PUBLIC_ADSENSE_SLOT`, redeploy, check `/ads.txt`
- [ ] In AdSense turn on **Privacy & messaging** (Google's certified consent message) for EEA/UK/Switzerland visitors
- [ ] Keep ads away from the Process/Download buttons (accidental clicks violate AdSense policy: the one slot is below the tool)

## Adding a tool

(Write the unit tests first: the pure builders in `src/lib/tools.ts` are tested in `tests/`, and every tool gets an end-to-end case with a real file in `e2e/run.mjs`.)


1. Add the ffmpeg arguments builder to `src/lib/tools.ts` with unit tests.
2. Add its page copy/options to `src/data/tools.ts` (a page is generated automatically).
3. Add a case to `e2e/run.mjs` that checks the real output with ffprobe.

## Limits to know

- First use downloads ~32 MB (cached afterwards). Single-threaded ffmpeg: a few minutes of video can take minutes to compress.
- Very large files can run out of browser memory (warning at 150 MB, hard stop at 500 MB, see `LIMITS`).
- No server-side fallback by design.
