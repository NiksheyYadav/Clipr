# Architect: video-tools-site
Pure core (`src/lib/tools.ts`): option validation, probe parser, argument builders, `planJob`. Browser shell (`src/lib/ffmpeg.ts`, `src/scripts/tool-ui.ts`): runs attempts, shows notes. Data (`src/data/*`): copy, options, next-steps. No server, no storage.
Failure modes: probe unreadable (-> safe path or clear error), copy attempt fails (-> ladder), out of memory on phones (existing 150/500 MB limits), CDN down (existing integrity-checked loader, `PUBLIC_FFMPEG_BASE` override). See ADR-006.
