# Clipune round: QA and security review (2026-12-29)

## QA (real browser, real ffmpeg.wasm, outputs checked with ffprobe)
- 47/47 end-to-end checks, 37 unit tests. New: resize (fits inside box, never enlarges by default, enlarges on request, vertical/square), audio converter (wav/flac/ogg/m4a/mp3 from an mp3 input, safe names),
  offline claim from our privacy guide (works with the network off after the converter is loaded: verified), brand = Clipune, contact email shown, robots/sitemap, analytics absent by default.
- Build variants verified by hand: analytics ON (script + privacy section present), noindex test deploy (noindex meta, `Disallow: /`, no analytics, canonical = pages.dev URL), launch check fails on a placeholder email.
- Production build: 29 pages. Guides are drafts of ~200-260 words; they read correctly but are thin for AdSense: expand before applying.
- Not verified: Safari/Firefox, real phones, files >150 MB, AdSense behaviour, whether Cloudflare's free plan terms (not only community answers) allow commercial sites.

## Security
- New third-party script only when `PUBLIC_CF_ANALYTICS_TOKEN` is set (Cloudflare beacon). No other new sinks; guides are static authored HTML (`set:html`), no user input reaches HTML.
- The contact email is public by owner's choice (spam risk accepted).
- Privacy text claims only documented behaviour (no query strings logged; no "cookieless" claim).
- Open: lawyer review of the GPL notice (ADR-003), consent set-up inside AdSense (README checklist).
