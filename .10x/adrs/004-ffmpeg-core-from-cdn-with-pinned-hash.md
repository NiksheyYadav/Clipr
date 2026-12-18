# ADR-004: Load the ffmpeg core from a CDN and verify a pinned SHA-384

**Status:** Accepted  **Date:** 2026-12-18  **Feature:** video-tools-site  **Author:** 10x-Team (Architect + Security)

## Context
`ffmpeg-core.wasm` is 32,232,419 bytes. Cloudflare Pages rejects assets over 25 MiB (verified in its docs, updated 2026-11-28).

## Decision
Fetch the core from jsDelivr (`@ffmpeg/core@0.12.10`), stream it with progress, compare its SHA-384 with the value pinned in `src/config.ts`,
and only then create a blob URL for `ffmpeg.load`. The base URL is configurable so tests serve a local copy.

## Alternatives Considered
| Alternative | Pros | Cons | Why Not |
|---|---|---|---|
| Host on Cloudflare R2 | Own infrastructure | Extra account/setup/cost | Possible later via `PUBLIC_FFMPEG_BASE` |
| Split the wasm into <25 MiB chunks | Stays on Pages | Custom loader, fragile | Complexity |
| Cloudflare Workers static assets | Same 25 MiB limit | Same | No gain |

## Consequences
+ Free, fast (CDN), tamper-evident. - Depends on jsDelivr availability; version bumps need new hashes.
Verified: the files served by jsDelivr match the pinned hashes, and CORS is `*`.
Update hashes: `openssl dgst -sha384 -binary FILE | openssl base64 -A` (prefix `sha384-`).
