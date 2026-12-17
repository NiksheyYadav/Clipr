# SDE: formats-codecs-2-4
Built: `clipr/formats.py` (formats, codecs, audio quality), `-f/-c/--audio-quality/--recode/-s`, `clipr formats`, web `format`/`codec`.
Hardening (review): SSRF-safe fallback, safe web defaults, conservative `clean`, Windows update launcher, clipboard utf-8,
console-safe output, shorter path templates, py3.9-safe annotations.
Tech debt: web UI has no format picker (API only); ALAC unsupported; guard is host-based (see ADR-001).
