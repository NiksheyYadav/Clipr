# SRE: video-tools-site
Static hosting: no servers to run. The dependency to watch is jsDelivr (ffmpeg core): add an uptime check on the core URL; fall back by setting PUBLIC_FFMPEG_BASE to a self-hosted R2/other URL. Optional cookieless analytics via Cloudflare Web Analytics.
