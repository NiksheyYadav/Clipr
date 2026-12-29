# Changelog

All notable changes to Clipr will be documented in this file.

## [2.4.0] - 2026-12-12 - Formats, codecs and audio

### Added
- `-f/--format`: video containers mp4, mkv, webm, mov, avi, flv (streams are copied, no re-encode) and audio formats
  mp3, m4a, aac, opus, vorbis/ogg, flac, wav. `clipr audio URL -f flac` works too.
- `-c/--codec`: prefer h264, h265/hevc, vp9, vp8 or av1.
- `--audio-quality`: 0-10 (0 best) or a bitrate such as 192k / 320k.
- `--recode`: re-encode into the chosen container when copying isn't possible (slow).
- `-s/--select`: any yt-dlp format selector. `clipr formats` lists supported formats; `clipr formats URL` lists a link's streams.
- Web API `/api/download` accepts optional `format` and `codec`.
- Clear message (and cleanup of the half-written file) when a container can't hold the streams.

### Security & reliability (from the pre-release review)
- Web: listens on 127.0.0.1 unless `HOST`/`PORT` is set; no CORS unless `CLIPR_CORS_ORIGINS`; page-scan fallback can no longer be
  pointed at internal addresses (links and redirects are checked).
- `clipr clean` only removes `.part`/`.ytdl` leftovers and refuses to run in your home folder or a drive root.
- Windows: `clipr update` launches pip without shell quoting; clipboard is read as UTF-8; shorter file-name templates
  (260-character path limit); output no longer crashes on consoles that can't print emoji.
- Python 3.9: fixed a `str | None` annotation that broke the web helpers.
- CI: tests run on Linux and Windows with Python 3.9, 3.12, 3.13.

### Notes
- ALAC is not offered: yt-dlp does not really produce it.
- Bare-number bitrates are used internally because yt-dlp silently ignores values like "320K".

## [2.3.0] - 2026-12-12

### Added
- Built-in commands: `clipr update` (also `-U`; upgrades Clipr **and** yt-dlp, uses `pipx upgrade` if installed with pipx;
  on Windows runs in a new window because clipr.exe can't replace itself), `doctor`, `open`, `list`, `info`, `audio`,
  `playlist`, `batch FILE`, `check` (is an update available? installs nothing), `paste` (links from the clipboard), `clean` (remove unfinished `.part` files, asks first), `version`.
- A mistyped command (`clipr updat`) no longer becomes a website lookup and a confusing DNS error: it says "not a link and not a Clipr command. Did you mean: clipr update".
- Friendly message for DNS errors (Windows 11001 / `getaddrinfo failed`) with fixes; `doctor` warns when pypi.org is unreachable.
- `clipr version`/`--version` no longer import yt-dlp (0.23s -> 0.07s).

## [Unreleased] - repo/web fixes (not part of the PyPI package)

- `api/index.py` (Vercel) ported to yt-dlp: any site; returns a direct media link instead of downloading on the server.
- SSRF guard for web servers: links to private/loopback/metadata addresses are refused (`CLIPR_ALLOW_PRIVATE=1` to allow on a private LAN).
- Removed `po_token.py` (YouTube tokens that were committed), the dead pytubefix code (`cli.py`, `youtube_downloader.py`,
  `services/playlist_downloader.py`), and tracked build junk (`dist/`, `egg-info`, `__pycache__`, a 24 MB mp4). Added `LICENSE` (MIT).

## [2.2.0] - 2026-12-12

### Added
- **Page fallback:** when yt-dlp has no extractor for a page, Clipr scans the page HTML for embedded video links
  (`<video>`, `<source>`, `og:video`, `.mp4/.m3u8/.webm` URLs, including ones hidden in JSON) and downloads those.
  It does not run JavaScript or bypass bot checks; button/captcha-gated pages get a clear message instead.
- **Web UI is now all-site too:** `services/universal_downloader.py` (yt-dlp) replaces the pytubefix downloader;
  any http(s) link is accepted; UI text no longer says "YouTube".

### Changed
- `requirements.txt` now installs `yt-dlp[default]` instead of pytubefix.

## [2.1.0] - 2026-12-12 - Any video, any site

### Changed
- Download engine switched from pytubefix to **yt-dlp**: works on YouTube plus 1000+ other sites and direct video links.
- CLI rewritten: `-q` accepts any height, `--info`, `--cookies-from-browser`, `-p` for playlists, clear exit codes (0 ok, 1 failed, 2 usage).
- Auto-detects Node.js/Deno/Bun for YouTube; works without ffmpeg (single pre-merged file) and says so.
- Dropped `tqdm`; lighter dependency set. Python 3.9+.
- `python -m clipr` now works.

### Fixed
- 2.0.0 on PyPI was unusable: its `clipr` command pointed at `cli:main`, but the wheel did not contain `cli.py`, so every run crashed with `ModuleNotFoundError: No module named 'cli'`. (2.0.1 corrected the entry point.)
- `pyproject.toml`: SPDX `license = "MIT"` needs setuptools>=77 (build requirement raised); removed package-data pointing at a nonexistent folder; version now has a single source (`clipr/__init__.py`).

### Added
- Offline test suite (`tests/`), `.gitignore`.

---
## [2.0.0] - 2025-12-22 - Clipr Rebrand

### 🎨 Major Rebrand
- **New Name**: YTSave → **Clipr**
- **New Tagline**: "Grab any video. Instantly."
- **New Logo**: Gradient play button design

### ✨ UI Redesign
- Premium glassmorphism dark theme
- Animated gradient backgrounds
- 3D hover effects on video cards
- Shimmer animation on progress bars
- Auto-paste URL from clipboard
- Smooth scroll-to-preview

### 🎯 UX Improvements
- Input validation with shake feedback
- Toast notifications with icons
- Improved mobile responsiveness
- Better empty state messaging

---

## [1.0.1] - 2025-12-22

### Fixed
- CLI argument parsing (URL as positional argument)
- Changed default port: 5000 → 8080 → 3000 (Windows socket issues)

### Added
- `CHANGELOG.md`
- `docs/` folder with documentation
- `docs/FUTURE_UPDATES.md` - AI features roadmap
- `docs/GETTING_STARTED.md` - Setup guide

---

## [1.0.0] - 2025-12-21

### Added
- 🎬 **Core Download Engine** - Download YouTube videos up to 4K quality
- 🎵 **Audio Extraction** - Extract audio as MP3 files
- 📋 **Playlist Support** - Download entire playlists
- 🌐 **Web Interface** - Modern dark-themed responsive UI
- 💻 **CLI Interface** - Full command-line support with progress bars
- 📊 **Progress Tracking** - Real-time download progress
- 🔄 **Queue Management** - Multiple concurrent downloads
- ⚙️ **Quality Selection** - Choose from available resolutions

### Technical
- Flask-based REST API server
- Pytubefix for YouTube extraction
- FFmpeg integration for video/audio merging
- Modular service architecture
