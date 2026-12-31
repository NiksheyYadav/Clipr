# Review: MOV/MKV to MP4, target size, IndexNow, affiliate slot (2026-12-31)

## Evidence (fresh run on the final tree)
- Unit: 134/134 (5 files). New: probe parser on real ffmpeg 6.1 logs, MOV/MKV/target-size builders, planJob, attempt ladder, IndexNow lib, affiliate helpers.
- Production build `npm run build:prod`: exit 0, 32 pages (launch check passes, IndexNow key validated).
- End to end with the real ffmpeg.wasm core and ffprobe: 72/72. New cases: MOV (HEVC to H.264; HEVC kept + hvc1 tag, frames identical; H.264 only repackaged, PCM to AAC), MKV (auto copy with identical frames, all audio + text subtitles as mov_text, re-encode, Vorbis converted alone, VP9+Opus to H.264+AAC), target size (3 MB video to under 1 MB and above 250 KB, already-under message, 2-hour clip refused with advice, 0 MB refused), IndexNow (key file served, dry run lists the sitemap, refuses PUBLIC_NOINDEX=1), affiliate consistency scan.
- Affiliate rendering checked by temporarily adding data and reading the built HTML (then restored): slot sits after the Download button, affiliate links get rel="sponsored noopener noreferrer" + label + disclosure, on-site and external non-affiliate links are correct, the guide disclosure sits before the article, the privacy section only appears when affiliate content exists, nothing renders with empty data. With the shipped data: 0 pages contain a sponsored link.

## Process
TDD: the first draft of the builders was written before tests; it was deleted, the tests were written and seen failing (44 red), then the code was re-written to pass. One red test was a wrong scenario in the TEST (600 s at 10 MB really is too small), fixed in the test. e2e cases were written before the UI wiring and seen failing (page missing).

## Security (manual; the security-review skill did not start: its setup command failed on this clone)
- Found and fixed: a non-affiliate external next-step link used target=_blank without rel="noopener". Now `noopener noreferrer`.
- ffmpeg arguments only come from validated enums/numbers and parsed codec names ([A-Za-z0-9_]); user file names never reach arguments (virtual input.<ext>). A hostile file's metadata cannot forge a stream line (a stream line must start with "Stream #").
- IndexNow: key is public by design; the script only contacts the site's own origin and api.indexnow.org, is a dry run unless --submit, refuses noindex/non-https/placeholder sites, and verifies the live key file first. Nothing runs in the build or CI.
- Affiliate: https-only for affiliate entries, invalid entries are never rendered, content is static (no user input in HTML).

## Not verified / limits
- The fallback ladder (a copy that fails, then re-encode) is unit-tested (runAttempts + builders) but no e2e file triggers a real copy failure. Image-based subtitle handling is unit-tested only (no PGS fixture could be made).
- Safari, Firefox, real phones, files over 150 MB, AdSense behaviour, a live IndexNow submission (site not deployed), Windows.
- HEVC copy ("keep original quality") is verified to be a bit-exact copy tagged hvc1; whether a given TV or PC plays it was not tested.
- Target size is an upper bound by construction (VBV cap + 6% margin) and was checked on one noisy clip (883,547 bytes for a 1 MB target); other content was not sampled.
