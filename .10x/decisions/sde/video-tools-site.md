# SDE: video-tools-site
Built the MVP in `site/` (see site/README.md). 2026-12-29 round: brand **Clipune** + public contact email (site.config.json), analytics option, noindex mode for test deploys,
new tools **Resize video** and **Audio converter** (pure builders in `lib/tools.ts`, copy in `data/tools.ts`), 12 new guides (14 total), nav + footer tool list.
Tests: 37 unit, 47 end-to-end checks with real ffmpeg.wasm (incl. offline-after-load claim, brand/contact/robots checks).
Tech debt: new guides are short drafts (~200-260 words), no Safari/Firefox e2e, no Lighthouse run, no i18n, no compress-to-target-size tool yet.

## 2026-12-31 round
Built (test-first): probe parser + `planJob`/`ProbePlan`, attempt ladder (`runAttempts`), MOV to MP4, MKV to MP4, compress to target size (3 new tool pages with original copy), IndexNow (lib, CLI, key endpoint, launch check), affiliate preparation (guide disclosure flag, empty `next-steps.ts`, slot under the Download button, conditional privacy section). Tech debt: probe parsing is regex based (guarded by real-log fixtures + e2e on the wasm core); `tool-ui.ts` result texts are growing (candidate for a small module).
