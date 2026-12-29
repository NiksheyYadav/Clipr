# Handoff (2026-12-29, paused by the owner: "wrap up and take notes")

## Done and merged to main
- PR #2 (Clipr 2.4.0 code), #4 (Clipune site: 7 tools, 14 guides), #5 (Jekyll exclude). GitHub Pages `build` + `deploy` are green on main (0c00fb8).
- Clipr 2.4.0 is on PyPI. Site is NOT deployed anywhere.

## In progress: branch `claude/site-tools-indexnow-17985586816027` (not merged, no PR yet)
Owner's request (5 items): 1) merge PR #5 + confirm Pages green (DONE), 2) IndexNow, 3) MOV to MP4 + MKV to MP4 pages (real converters, original copy), 4) compress to target size, 5) affiliate prep (disclosure option for guides + optional "next step" slot after results, NO links yet).

Committed: ADR-006 (design for 2-5), architect + staff-engineer notes.
Uncommitted-then-committed in this wrap-up (code written, **only partly verified**):
- `site/src/lib/tools.ts`: `Probe` + `parseProbe`, attempt ladder (`Job.fallbacks`, `Job.note` replace `fallbackArgs`), `movToMp4Job`, `mkvToMp4Job`, `sizeBudget`, `autoHeight`, `targetSizeJob`, `planJob`/`ProbePlan`. Existing 37 unit tests pass and the site builds. **The new functions have NO tests yet and have never run in a browser.**
- `site/src/lib/ffmpeg.ts`: only a minimal change so it reads `job.fallbacks`. It does NOT yet probe, so the three new tools cannot work in the UI yet.

## NOT done (in this order)
1. `ffmpeg.ts`: `probeInput` (run `ffmpeg -hide_banner -i`, collect `log` events, `parseProbe`), `runJob` accepting `Job | ProbePlan`, writing the file once, returning `{ blob, notes }` (job.note + the winning fallback's note).
2. `tool-ui.ts`: use `planJob`; suffix map for new ids; result messages (target-size: "already under target", "smaller than target because..."); show notes (new `data-result-note` in `ToolApp.astro`).
3. `data/tools.ts`: three new entries (`mov-to-mp4`, `mkv-to-mp4`, `compress-to-size` with slug `compress-video-to-size`), original copy + FAQ, update `related`; link them from guides (mov, mkv, reduce-size).
4. IndexNow: `src/lib/indexnow.mjs` (key regex, sitemap `<loc>` extraction, same-host filter, payload), `scripts/indexnow.mjs` (dry run by default, `--submit` to send, refuse noindex/non-https, verify live key file first), endpoint `src/pages/[indexnowKey].txt.ts`, `indexnowKey` (random 32 hex, public by design) in `site.config.json`, check in `check-launch.mjs`, README. Never submit from CI/build. Only helps Bing, Yandex, Naver, Seznam, Yep; Google needs Search Console.
5. Affiliate prep: `Guide.affiliate?`, one disclosure line above the article, `src/data/next-steps.ts` (EMPTY), `NextStep` aside under the Download row (https only, `rel="sponsored noopener noreferrer"`, visible "Affiliate link" label), privacy "Affiliate links" section only when any is active. Tests: guides containing `sponsored` must set `affiliate: true`; next-step entries must be valid. Ship with zero links.
6. Tests: unit tests for `parseProbe` using the real ffmpeg logs (fixtures were generated in the scratchpad: HEVC mov, H.264+PCM mov, MKV with 2 audio + SRT, H.264+Vorbis mkv, VP9+Opus mkv), the three builders, planJob validation, IndexNow lib. e2e with real ffmpeg.wasm + ffprobe: MOV both modes (HEVC copy keeps hvc1; md5 of video frames equal on a true copy), MKV auto/all-audio/keep-subs/Vorbis fallback/VP9 re-encode, target size (output <= target on a noisy 8 s clip; refusal on a 2-hour tiny clip), `/<key>.txt` served, IndexNow dry run, no page with `rel="sponsored"` lacks an affiliate label.
7. State: sde/qa/security/devops notes, status.md, CHANGELOG; open a draft PR; watch CI; merge only with the owner's yes.

## Facts worth keeping
- Real ffmpeg `-i` log samples (6.1): mov `Stream #0:0[0x1]: Video: hevc (Main) (hvc1 / 0x31637668), yuv420p(tv, progressive), 640x480 ...`; mkv `Stream #0:1: Audio: aac (LC), 44100 Hz...`; `Stream #0:3: Subtitle: subrip`; `Duration: 00:00:03.00, ...`. The wasm core is a different ffmpeg build: the e2e must confirm its log matches.
- Target size design: `-crf 23 -maxrate R -bufsize R`, `R = (target*1e6*8*0.94 - audio*duration)/(duration+1)`; refuse when R < 100 kb/s; auto height 360/480/720 below 250/600/1500 kb/s.
- Owner rules still in force: no deploy, no Cloudflare/AdSense/registrar actions, no PyPI publish without a fresh yes and a new token (the old one must be revoked: still pending), email hello@nikshey.xyz is public by the owner's choice, no Monetag, no affiliate links yet.
- Owner's pending tasks: revoke the PyPI token, yank 2.0.0, buy clipune.com, pages.dev test deploy with `PUBLIC_NOINDEX=1` + `PUBLIC_SITE_URL`, expand the guides, test YouTube on a normal connection.
