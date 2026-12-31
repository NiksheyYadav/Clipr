# Status (2026-12-29)
- Clipr 2.4.0 is published on PyPI and its code is on `main` (PR #2 merged 2026-12-29, with a merge commit). Owner still has to: revoke the PyPI token pasted in chat, yank 2.0.0, test YouTube on a normal connection.
- **Clipune site (not deployed):** 7 tools, 14 guides, brand + contact set, analytics option, noindex test mode. Unit 37/37, e2e 47/47, CI green on the PR (including a CI fix: the launch check rejects example.* placeholders, so CI now builds with the real defaults).
- Owner decisions received 2026-12-29: brand Clipune, contact hello@nikshey.xyz, merge #2 then #4, analytics yes, guides, resize + audio tools. Owner deploys on Cloudflare Pages (pages.dev first, then clipune.com).
- Waiting on the owner: buy domain, Cloudflare deploy + env vars, expand/review guides, AdSense application after 2-4 weeks of indexing, lawyer check of the GPL notice.

## Update 2026-12-29 (late)
- PR #5 merged; GitHub Pages build/deploy green on main.
- Next-tools work (IndexNow, MOV/MKV to MP4 pages, compress to target size, affiliate prep) is **paused part-way** on branch `claude/site-tools-indexnow-17985586816027`: design (ADR-006) and the core builders in `tools.ts` exist, but nothing is wired into the UI, nothing new is tested, and none of it is on main. See handoff.md for the ordered list.

## Update 2026-12-31
- Done and merged: PR #5 (Pages fix, build+deploy green), PR #6 (FUNDING.yml; GitHub Sponsors profile is live).
- On branch `claude/site-tools-indexnow-17985586816027` (draft PR): MOV to MP4, MKV to MP4, compress to target size, IndexNow (CLI + key file), affiliate preparation (no links). Fresh evidence (after the code-review fixes): unit 153/153, build:prod exit 0 (32 pages), e2e 77/77. Details and gaps: `.10x/reviews/2026-12-31-tools-indexnow-affiliate.md`.
- Supersedes the 2026-12-29 "paused" note: that work is now complete on the branch.
