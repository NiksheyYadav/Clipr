# Status (2026-12-29)
- Clipr 2.4.0 is published on PyPI and its code is on `main` (PR #2 merged 2026-12-29, with a merge commit). Owner still has to: revoke the PyPI token pasted in chat, yank 2.0.0, test YouTube on a normal connection.
- **Clipune site (not deployed):** 7 tools, 14 guides, brand + contact set, analytics option, noindex test mode. Unit 37/37, e2e 47/47, CI green on the PR (including a CI fix: the launch check rejects example.* placeholders, so CI now builds with the real defaults).
- Owner decisions received 2026-12-29: brand Clipune, contact hello@nikshey.xyz, merge #2 then #4, analytics yes, guides, resize + audio tools. Owner deploys on Cloudflare Pages (pages.dev first, then clipune.com).
- Waiting on the owner: buy domain, Cloudflare deploy + env vars, expand/review guides, AdSense application after 2-4 weeks of indexing, lawyer check of the GPL notice.
