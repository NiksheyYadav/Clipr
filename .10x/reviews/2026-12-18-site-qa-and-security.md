# Video tools site: QA and security review (MVP)

## QA (real browser)
- Unit: 33 tests for every ffmpeg argument builder, time parsing and safe file names.
- End to end (`site/e2e/run.mjs`): headless Chromium + real ffmpeg.wasm, outputs verified with ffprobe: 30/30 pass.
  Audio mp3/m4a/aac/wav/flac/ogg; compress (H.264, scales down, never up); convert mp4/webm/mkv/mov/avi; trim fast + precise; invalid range error;
  GIF; cancel then run again; no page errors on any tool page.
- Production build: 15 pages, 276 KB total, largest file 14 KB. jsDelivr files verified against the pinned hashes.
- NOT verified: Safari/Firefox, real phones, large (>150 MB) files, long videos' speed, AdSense behaviour (needs an approved account).

## Security
- No innerHTML/eval; user file names only reach `textContent` and a sanitised `download` name (tested). `set:html` is used only for static authored content.
- Core file integrity: SHA-384 pinned (ADR-004). No uploads, no cookies of our own; ads and consent are off until configured.
- Headers: nosniff, referrer policy, permissions policy. No CSP (ads need broad script/frame sources); revisit once ad setup is final.
- Open: GPL notice sufficiency (ADR-003), consent set-up in the AdSense account (README checklist), owner's real contact email (placeholder in config).
