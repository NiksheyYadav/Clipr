# Architect: video-tools-site
Static Astro site (`site/`), Cloudflare Pages. `lib/tools.ts` pure arg builders; `lib/ffmpeg.ts` browser runner (verified CDN core, progress, cancel, fallback args);
`data/tools.ts` drives page generation; `scripts/tool-ui.ts` is the only DOM logic. Failure modes: CDN down, out of memory, unsupported codec, tab closed. See ADR-002/003/004.
