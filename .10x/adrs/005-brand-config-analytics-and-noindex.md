# ADR-005: Brand/contact in a JSON file, opt-in analytics, noindex for test deploys

**Status:** Accepted  **Date:** 2026-12-29  **Feature:** video-tools-site  **Author:** 10x-Team (Architect + Security)

## Context
The owner chose the brand **Clipune** and the public contact email. The same values are needed by Astro code and by the Node launch-check script. The owner also wants analytics, and wants to test on `*.pages.dev` before buying the domain.

## Decision
- Defaults for name, URL and email live in `site/site.config.json` (read by `src/config.ts` and `scripts/check-launch.mjs`); env vars override.
- Cloudflare Web Analytics is opt-in: the beacon is added only when `PUBLIC_CF_ANALYTICS_TOKEN` is set and the build is not noindex; the privacy page gains an "Analytics" section only then.
- `PUBLIC_NOINDEX=1` adds `noindex`, makes `robots.txt` `Disallow: /`, and disables analytics, so a test deploy can never pollute search results or statistics.

## Alternatives Considered
| Alternative | Pros | Cons | Why Not |
|---|---|---|---|
| Env vars only | One mechanism | check-launch could not see defaults; brand scattered | Two sources of truth |
| Cloudflare auto-injected analytics (dashboard toggle) | No code | Privacy page cannot reflect it; harder to turn off per environment | Less control |
| Block pages.dev via robots only | Simple | Ignored by some crawlers; canonical still wrong | noindex meta is the stronger signal |

## Consequences
+ One place to rename the brand; safe test deploys. - The beacon is a third-party script (blockable by ad-blockers; data kept ~6 months per Cloudflare docs).
Note: Cloudflare's FAQ confirms query strings are not logged, but it does not state "cookieless"; the privacy text deliberately claims only what is documented.

## Naming note (open)
Clipune is close to the open-source downloader's name (Clipr). ADR-003 keeps the ad site unlinked from Clipr; similar names weaken that separation slightly. Accepted by the owner.
