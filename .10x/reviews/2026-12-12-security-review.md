# Security review, pre-2.4.0 (branch claude/formats-codecs-*)

| # | Severity | Finding | Status |
|---|---|---|---|
| 1 | Medium | SSRF via page-scan fallback in web path (links in a page and redirects could target internal addresses) | Fixed: `candidate_urls(url_ok=...)`, guarded redirects |
| 2 | Medium | `python app.py` bound to 0.0.0.0 by default; CORS open to all origins | Fixed: loopback default, opt-in CORS (ADR-001) |
| 3 | Medium | `clipr clean` deleted generic `.tmp/.temp` files recursively in any `-o` folder | Fixed: only `.part`/`.ytdl`/`.part-Frag*`, refuses home/root |
| 4 | Low | PyPI/GitHub secrets | None in tree or history. Old YouTube PO token remains in history (expired, file removed) |
| 5 | Info | Command injection | All subprocess calls use argument lists; no shell=True; no string-built shell commands left |
| 6 | Info | Path traversal | Output paths come from fixed dirs + yt-dlp-sanitised names; no endpoint serves arbitrary files |

## Residual risk (documented, not fixed)
- DNS rebinding (host checked at request time) and redirects performed inside yt-dlp itself.
  For a public deployment add an egress policy.
- Web app is unauthenticated and unbounded (disk fill, abuse): fine for local use, needs auth/rate limits if public.
