# ADR-001: Web server safe defaults (loopback bind, no open CORS, SSRF guard)

**Status:** Accepted
**Date:** 2026-12-12
**Feature:** formats-codecs-2-4 (hardening review)
**Author:** 10x-Team (Architect + Security)

## Context
`python app.py` bound to 0.0.0.0 and enabled CORS for every origin. On a laptop that exposes an
unauthenticated downloader to the local network and to any website the user visits. The page-scan fallback
also followed redirects and links found in pages, so a public page could point the server at internal addresses.

## Decision
- Bind to 127.0.0.1 unless `HOST` is set or `PORT` is set (containers/Railway).
- No CORS unless `CLIPR_CORS_ORIGINS` is set (the UI is served by the same app).
- Public-address guard (`is_public_url`) on API input, on redirects and on every link found in a page.

## Alternatives Considered
| Alternative | Pros | Cons | Why Not |
|---|---|---|---|
| Keep 0.0.0.0, add auth | Works for LAN use | Needs accounts/tokens for a local tool | Over-engineered for the common case |
| Egress proxy / network policy only | Strongest | Deployment-specific | Not available to pip users; can be added later |

## Consequences
- Positive: safe by default for local use; public deployments keep working (PORT/HOST).
- Negative: LAN access now needs `HOST=0.0.0.0`; a separate front-end needs `CLIPR_CORS_ORIGINS`.
- Risks: the guard checks the host as typed, so DNS rebinding and a public site redirecting inside yt-dlp's own
  requests are not covered. Mitigation for hardened deployments: network egress policy.

## Dependencies
Relies on `utils/validators.is_public_url`; `CLIPR_ALLOW_PRIVATE=1` disables it for private-LAN use.
