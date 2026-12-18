# Video tools site (ad-supported): design notes  [MVP BUILT 2026-12-18: see .10x/status.md]

## Decision log (owner-approved unless marked)
- Original plan was a hosted "paste link, download" site with ads. Rejected by the team: ad networks (AdSense) disallow ads next to
  copyright-infringing content or links to it; YouTube blocks cloud/datacenter IPs (seen in this project); legal/hosting risk. Not building it.
- **Chosen direction (owner picked A): free in-browser video/audio tools site, monetised with ads.** Files never leave the device (ffmpeg.wasm).
- **MVP tools (owner picked all four):** Video to audio (MP3/M4A/WAV/FLAC/OGG), Compress video, Convert format (mp4/mkv/webm/mov/avi), Trim/Cut + GIF maker
  (separate SEO pages: /video-to-mp3, /compress-video, /convert-video, /trim-video, /video-to-gif).
- **Tech (owner picked option 2):** Astro static site in `site/` of this repo, hosted on Cloudflare Pages (free plan is allowed for commercial use;
  Vercel Hobby is non-commercial, so avoid it for an ads site). No server, no database.
- Section 1 of the design was shown and the owner replied "research yourself and build it" => treat as approval; remaining decisions are the team's.
- **Team decision A (needs ADR-002):** use the single-thread ffmpeg core. Multi-thread needs COOP/COEP headers, which break AdSense scripts/iframes. Cost: roughly 2-3x slower.
- **Team decision B (needs ADR-003):** do NOT link to Clipr (the downloader) from the ad site, and give the site its own brand/domain. Reason: AdSense policy risk by association.
- Consent: gate ad scripts behind a consent banner; the owner must also enable Google's certified CMP ("Privacy & messaging") in AdSense for EEA/UK visitors.
- Licensing: ffmpeg.wasm core may include GPL components (x264); publish a /licenses page with notices and a source link. Verify exact licences of the pinned core.

## Research so far
- Verified in this sandbox: Node v22.23.5, npm 10.9.9, npm registry reachable; astro 7.5.2, @ffmpeg/ffmpeg 0.12.15, @ffmpeg/core 0.12.10 (unpacked ~64 MB), vitest 5.1.2.
  Playwright Chromium is pre-installed (/opt/pw-browsers) for real end-to-end tests.
- Context7 library id for docs: /ffmpegwasm/ffmpeg.wasm (not read yet).
- **Cloudflare Pages per-file limit 25 MiB: VERIFIED in the official docs (updated 2026-11-28); core wasm is 32,232,419 bytes (ADR-004). Originally:** search result saved at
  /root/.claude/projects/-home-user-Clipr/d2999d94-b6da-5f7f-a1e5-be3b0d4150a2/tool-results/mcp-Firecrawl-blob-1797509190170-q66q8w.json (may be gone; re-run the search).
  If true, ffmpeg-core.wasm (~30 MB) cannot be hosted on Pages: load it from a CDN (jsDelivr/unpkg), fetch it, verify a pinned SHA-384, then use a blob URL.
  Make the core base URL configurable (PUBLIC_FFMPEG_BASE) so tests can serve a local copy from node_modules.
- AdSense current policy text and the exact consent requirements were NOT read yet (only search snippets). Re-verify before launch. Expect: privacy policy, original content, ads.txt, no ads near download buttons.
- Realistic income (estimate only): a few dollars RPM; ~100k pageviews/month is roughly $100-500; 3-6 months for SEO traffic; AdSense approval needs original content + policy pages.

## Design (Section 1, approved)
Pages: / , 5 tool pages, /about /privacy /terms /contact /licenses, /guides/*. Components: ToolLayout.astro (SEO meta, JSON-LD FAQ, ad slots), FileDrop, ffmpeg client
(the FFmpeg class already runs in its own worker), tools/*.ts = pure functions that build ffmpeg arguments (unit-testable).
Flow: File -> browser memory -> ffmpeg.wasm -> output Blob -> download. Nothing is uploaded.

## Planned ffmpeg recipes (verify encoders exist in the pinned core with `-encoders` in an e2e test)
- audio: `-vn -c:a libmp3lame -b:a 192k` (m4a: aac, wav: pcm_s16le, flac, ogg: libvorbis)
- compress: `-c:v libx264 -crf 28 -preset veryfast -c:a aac -b:a 128k -movflags +faststart` (+ optional `-vf scale=-2:720`), levels Light/Medium/Strong
- convert: mp4 (x264+aac), webm (vp8/vp9 fast settings + vorbis/opus), mkv (try `-c copy`, else re-encode), mov, avi (mpeg4+mp3)
- trim: fast `-ss -to -c copy` (keyframe-inexact) or precise re-encode
- gif: `fps=12,scale=480:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse -loop 0`
- Vite/Astro: exclude @ffmpeg/ffmpeg and @ffmpeg/util from optimizeDeps. File-size cap with a mobile warning (wasm memory limits).

## Next steps (resume here)
1. Re-verify Cloudflare Pages limits; read ffmpeg.wasm docs (Context7 /ffmpegwasm/ffmpeg.wasm) and AdSense consent/placement policy.
2. Write ADR-002 (single-thread core) and ADR-003 (separate brand, no Clipr link), plus the remaining `.10x/decisions/*` files and status/handoff.
3. Scaffold `site/` (Astro), implement lib/tools.ts + vitest unit tests, ToolLayout/FileDrop/ffmpeg client, 5 tool pages with original copy + FAQ JSON-LD,
   legal pages (contact email is a placeholder in config: do NOT use the owner's real email without asking), consent banner + AdSlot (inert until PUBLIC_ADSENSE_CLIENT is set), `_headers`, sitemap, robots.
4. Playwright e2e in headless Chromium: real ffmpeg.wasm run for each tool on a tiny generated video; check outputs with ffprobe.
5. CI workflow for `site/`, build, then a draft PR. Do NOT deploy or touch the owner's Cloudflare/AdSense accounts; hand over the deploy + AdSense steps.
