# Staff engineer: video-tools-site
Patterns: builders are pure and take `Probe`; UI never builds ffmpeg arguments; every new tool needs (1) unit tests, (2) an e2e case with a real file checked by ffprobe, (3) its own copy. Guards in tests: affiliate content must be flagged and https/sponsored; guides containing `rel="sponsored"` must set `affiliate: true`; IndexNow key format; sitemap URL extraction.
Rule for "X to Y" pages: allowed only with behaviour and copy that differ from the generic converter. Today: MOV to MP4, MKV to MP4.
