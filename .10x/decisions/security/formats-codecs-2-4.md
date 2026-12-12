# Security: formats-codecs-2-4
See `.10x/reviews/2026-12-12-security-review.md` and ADR-001. Threat model: local tool (CLI + localhost UI) and optional
public deployment (Railway/VPS/Vercel). Main risks were SSRF and exposure of an unauthenticated service; both addressed for the local case.
