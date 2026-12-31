# ADR-006: Probe-planned jobs, target-size compression, IndexNow, and a disabled affiliate slot

**Status:** Accepted  **Date:** 2026-12-29  **Feature:** video-tools-site  **Author:** 10x-Team (Architect + Staff Engineer + Security)

## Context
The owner asked for four additions: (1) IndexNow so Bing-family engines hear about pages quickly, (2) separate MOV to MP4 and MKV to MP4 tool pages that run a real converter with original content (no mass-produced duplicates), (3) a "compress to a target size" tool, (4) affiliate preparation with no affiliate link live yet.
Three of the tools need to know what is *inside* the file before they can choose ffmpeg arguments: the video length (target size), the video/audio codecs (MOV and MKV: copy or re-encode?) and whether subtitles are text or image based (MP4 only stores text subtitles). The HTML `<video>` element cannot read MKV/AVI, so it cannot be the source of truth.

## Decision
1. **Probe inside the same ffmpeg session.** `runJob` writes the file to ffmpeg's virtual file system once, runs `ffmpeg -i`, parses the stream log (`parseProbe`, pure and unit-tested against real ffmpeg output) and only then builds the arguments. `planJob()` validates the user's options immediately (before the expensive file write) and returns either a ready `Job` or a `ProbePlan { needsProbe, build(probe) }`.
2. **Attempt ladder instead of one fallback.** A job is a list of attempts (`args` plus `fallbacks: {args, note}[]`). The first attempt that exits 0 wins; the note of a fallback that was used is shown to the user ("Subtitles were left out because MP4 cannot store image subtitles"). Replaces the single `fallbackArgs`.
3. **MOV page and MKV page are real, different tools**, not templated copies: MOV decides between *most compatible (H.264)* and *keep original quality (copy, hvc1 tag for HEVC)* and maps only the main video+audio (iPhone files carry extra data streams that break MP4 muxing). MKV decides per stream (copy video if H.264; copy audio only if AAC/MP3, else AAC), lets the user pick first/all audio tracks, keeps text subtitles as `mov_text` or drops them. Each page has its own copy, FAQ and tips. No other "X to Y" pages are added; any future one needs the same bar (own behaviour + own content).
4. **Target size = constrained-quality CRF with a VBV cap**, not two-pass: `-crf 23 -maxrate R -bufsize R`, with `R = (usableBits - audioBits) / (duration + 1)` and `usableBits = target * 0.94 * 8` (decimal MB, so it is also under a MiB limit). The VBV bound makes "never above the target" a property of the encoder rather than a hope; easy videos simply come out smaller. Resolution "auto" lowers the height when the video bit rate is low (below 250 / 600 / 1500 kb/s -> 360 / 480 / 720 p; never enlarges). If the budget would be under 100 kb/s the tool refuses and says to trim first.
5. **IndexNow is manual and key-file based.** The key is public by design (it only proves ownership), so it lives in `site.config.json`, is served at `/<key>.txt` by an Astro endpoint, and `scripts/indexnow.mjs` submits the sitemap URLs to `api.indexnow.org`. The script is a dry run unless `--submit` is passed, refuses `PUBLIC_NOINDEX=1` and non-https/placeholder hosts, and verifies the live key file first. Nothing is submitted from CI or at build time (the site is not deployed yet and a build must not talk to a search engine).
6. **Affiliate slot ships disabled.** Guides get `affiliate?: boolean` (renders one disclosure line above the article text, wording from `SITE.affiliateDisclosure`). Tool results get an optional "next step" aside fed from `src/data/next-steps.ts` (empty). Entries must be https, are rendered `rel="sponsored noopener noreferrer"`, carry a visible "Affiliate link" label and the disclosure, and sit *below* the Download row (never between the user and the Download button; AdSense also forbids placements that provoke accidental clicks). The privacy page gets an "Affiliate links" section only when any guide or next-step is affiliate. Tests enforce the rules for whatever data exists later.

## Alternatives Considered
| Alternative | Pros | Cons | Why Not |
|---|---|---|---|
| Probe with an HTML `<video>` element | No ffmpeg call | Cannot read MKV/AVI/most codecs | The pages that need it are exactly MKV/MOV |
| Probe in a separate `writeFile` before the job | Simple code | Writes a 500 MB file twice | Doubles memory and time on phones |
| Two-pass x264 for target size | Uses the whole budget, closest to target | Doubles encode time in single-thread wasm; log files in the virtual FS | CRF + VBV cap is single pass and guarantees the upper bound |
| Pure single-pass ABR for target size | Simple | Can overshoot on hard content, undershoot on easy | No guarantee either way |
| Template 50 "X to Y" pages | More long-tail keywords | Thin duplicate pages; the case the owner and Google both warn about | Only pages with distinct behaviour and copy |
| Submit to IndexNow in CI after each deploy | Hands-free | Deploy happens on Cloudflare, not in CI; would submit before the page is live | Manual after deploy is honest and cheap |
| Put the affiliate link in the Download button area | Higher clicks | Accidental clicks, AdSense policy risk, deceptive | Placed below, labelled |

## Consequences
+ MKV/MOV conversions work on real-world files (extra data streams, PGS subtitles, Vorbis/DTS audio) instead of failing; target-size output is bounded; affiliate rollout is a data change, not a code change.
- A probe adds a short extra ffmpeg call; the `-i` log format is parsed with regexes (covered by fixtures from real files, plus an e2e that runs the real wasm core, so a core upgrade that changes the log format fails CI).
- VBV-capped CRF can come out well under the target for easy videos (documented in the FAQ).
- IndexNow only reaches Bing, Yandex, Naver, Seznam and Yep, not Google.

## Risks
Probe parsing breaking on an unusual file -> tools fall back to the safe full re-encode (MOV/MKV) or refuse with a clear message (target size). Copying HEVC into MP4 may not play on every device -> default is "most compatible", and the page says so.

## Dependencies
Builds on ADR-002 (single-thread ffmpeg), ADR-004 (pinned core, so the log format is stable per release) and ADR-005 (config in `site.config.json`).
