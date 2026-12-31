# Handoff (2026-12-31)

## State
- main: Clipr 2.4.0 code, Clipune site (7 tools, 14 guides), Pages fix, FUNDING.yml. GitHub Pages build/deploy green.
- Branch `claude/site-tools-indexnow-17985586816027` (draft PR): + MOV to MP4, MKV to MP4, Compress to target size (10 tools), IndexNow, affiliate preparation (no links). Evidence in `.10x/reviews/2026-12-31-tools-indexnow-affiliate.md`. Merge only with the owner's yes.
- Still NOT deployed anywhere. No affiliate link exists. IndexNow has never been submitted (needs a live site).

## Owner's tasks (unchanged and still open)
1. Revoke the PyPI token that was pasted in chat; yank 2.0.0 on PyPI.
2. Buy clipune.com; deploy on Cloudflare Pages: first pages.dev with `PUBLIC_NOINDEX=1` + `PUBLIC_SITE_URL=https://<project>.pages.dev`; then attach the domain, remove NOINDEX, set the real URL, analytics token.
3. After it is live: `npm run indexnow` (dry run) then `npm run indexnow -- --submit`; submit the sitemap in Search Console and Bing Webmaster Tools.
4. Expand the 14 guides before applying to AdSense; lawyer check of the GPL notice on /licenses.
5. Test YouTube on a normal connection (Clipr).

## Rules still in force
No deploy or Cloudflare/AdSense/registrar actions by Claude; no PyPI publish without a fresh yes and a new project-scoped token; no Monetag/pop-unders; no affiliate links until the owner provides one; `hello@nikshey.xyz` is public by the owner's choice; ad site stays unlinked from Clipr (ADR-003); no force-push.

## Ideas not built
Hindi pages, Lighthouse + Safari/Firefox e2e, a real failing-copy e2e fixture, more "X to Y" pages only if they behave and read differently (ADR-006).
