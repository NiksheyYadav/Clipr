# Senior engineer: video-tools-site
Reviewed own code: -t instead of -to for trims, copy then re-encode fallback, deleteFile cleanup in finally, terminate() semantic for cancel, no upscaling in compress.
Known weak spots: progress is unreliable for stream copy (indeterminate bar), webm uses VP8 for speed, size caps are guesses.
