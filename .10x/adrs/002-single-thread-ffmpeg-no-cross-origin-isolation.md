# ADR-002: Single-thread ffmpeg core, no cross-origin isolation

**Status:** Accepted  **Date:** 2026-12-18  **Feature:** video-tools-site  **Author:** 10x-Team (Architect + Security)

## Context
Multi-threaded ffmpeg.wasm needs SharedArrayBuffer, i.e. cross-origin isolation (COOP/COEP headers). COEP `require-corp` blocks cross-origin
scripts/iframes that do not opt in, which includes AdSense. The site's income is ads.

## Decision
Use the standard single-thread `@ffmpeg/core` (verified: built with `--disable-pthreads`) and send no COOP/COEP headers.

## Alternatives Considered
| Alternative | Pros | Cons | Why Not |
|---|---|---|---|
| `@ffmpeg/core-mt` + COOP/COEP | 2-3x faster | Breaks AdSense; Safari quirks | Ads are the business model |
| COEP `credentialless` | Keeps some third parties | Not supported by Safari; ad iframes still uncertain | Unverifiable here |
| Server-side ffmpeg | Fast, handles huge files | Costs money, uploads, privacy and abuse issues | Contradicts the no-upload promise |

## Consequences
+ Ads work, simple headers, one code path. - Slower conversions (see README "Limits"). Risk: users abandon slow compressions; mitigate with
progress, cancel, honest copy and size caps. Revisit with `core-mt` only for ad-free pages if speed becomes the main complaint.

## Dependencies
Constrains header config (`public/_headers`: no COOP/COEP).
