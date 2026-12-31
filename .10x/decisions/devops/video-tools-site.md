# DevOps: video-tools-site
CI: `.github/workflows/site.yml` (unit, production build, e2e with real ffmpeg.wasm). Deploy (owner does it): Cloudflare Pages from `site/`, build `npm run build:prod`, output `dist`, `NODE_VERSION=22`.
Order: 1) test on `*.pages.dev` with `PUBLIC_NOINDEX=1` + `PUBLIC_SITE_URL` = that address; 2) buy domain, attach, remove NOINDEX, set `PUBLIC_SITE_URL=https://clipune.com`; 3) add `PUBLIC_CF_ANALYTICS_TOKEN`; 4) Search Console + Bing sitemap, IndexNow (Bing/Yandex/Naver/Seznam/Yep only, not Google).
Rollback: Pages "rollback to previous deployment". Never deploy a build whose launch check was skipped.

IndexNow: run `npm run build && npm run indexnow` (dry run) and `npm run indexnow -- --submit` only after the site is live. Not part of CI or the build. New CI coverage: the existing `site` job already runs unit + build:prod + e2e (now 72 cases incl. a second build for the IndexNow dry run).
