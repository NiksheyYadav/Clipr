# SDE: video-tools-site
Built the MVP in `site/` (see site/README.md). 2026-12-29 round: brand **Clipune** + public contact email (site.config.json), analytics option, noindex mode for test deploys,
new tools **Resize video** and **Audio converter** (pure builders in `lib/tools.ts`, copy in `data/tools.ts`), 12 new guides (14 total), nav + footer tool list.
Tests: 37 unit, 47 end-to-end checks with real ffmpeg.wasm (incl. offline-after-load claim, brand/contact/robots checks).
Tech debt: new guides are short drafts (~200-260 words), no Safari/Firefox e2e, no Lighthouse run, no i18n, no compress-to-target-size tool yet.
