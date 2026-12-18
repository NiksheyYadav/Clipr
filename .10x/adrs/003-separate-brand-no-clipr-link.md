# ADR-003: Ad site is a separate brand and does not link to the Clipr downloader

**Status:** Accepted  **Date:** 2026-12-18  **Feature:** video-tools-site  **Author:** 10x-Team (CTO + Security)

## Context
Ad networks restrict ads next to content that facilitates copyright infringement, including links to it. Clipr is a general downloader.
The tools site (convert/compress/trim/GIF of files the visitor already has) is a different, ad-friendly product.

## Decision
Separate brand and domain; no link, mention or shared analytics between the ad site and Clipr. Clipr stays open source on GitHub.

## Alternatives Considered
| Alternative | Pros | Cons | Why Not |
|---|---|---|---|
| Cross-link for traffic | Free promotion | Risks AdSense rejection/ban by association | Not worth the account risk |
| Put the tools inside the Clipr brand | One brand | Same risk | Same |

## Consequences
+ Protects the ad account. - No free traffic from Clipr to the site.

## Licensing note (open item for the owner)
The ffmpeg core is `GPL-2.0-or-later` (x264/x265 built in). The site serves it unmodified, from a CDN, and publishes notices and source links
on `/licenses`. Whether that fully satisfies the GPL for a web delivery of the binary should be confirmed with a lawyer before launch.
