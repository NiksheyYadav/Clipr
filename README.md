# 🎬 Clipr

**Grab any video. Instantly.** A small command-line downloader for YouTube and 1000+ other sites
(Instagram, X/Twitter, TikTok, Vimeo, Reddit, Facebook, Twitch, direct `.mp4` links, ...).
Powered by [yt-dlp](https://github.com/yt-dlp/yt-dlp).

## Install

```bash
pip install -U clipr-yt
```

Needs Python 3.9+. Two optional extras make it much better:

| Tool | Why | Install |
|------|-----|---------|
| **ffmpeg** | best quality (merges video + audio) and real MP3 files | `winget install ffmpeg` · `brew install ffmpeg` · `sudo apt install ffmpeg` |
| **Node.js / Deno / Bun** | YouTube needs a JavaScript runtime | [nodejs.org](https://nodejs.org), or `pip install -U "clipr-yt[deno]"` |

Clipr works without them (single pre-merged file, original audio format) and tells you when it falls back.

## Use

```bash
clipr https://www.youtube.com/watch?v=VIDEO_ID          # best quality
clipr https://vimeo.com/12345 -q 720p                   # cap the height
clipr https://x.com/user/status/123456                  # any supported site
clipr https://youtu.be/VIDEO_ID -a                      # audio only (MP3)
clipr https://youtube.com/playlist?list=PLAYLIST_ID     # whole playlist
clipr URL --info                                        # show details, don't download
clipr URL -o ~/Videos                                   # choose the folder
clipr URL --cookies-from-browser chrome                 # sign-in / "confirm you're not a bot" pages
```

Files go to `~/Downloads/Clipr` by default. Run `clipr --help` for everything.

### Formats, codecs and audio

```bash
clipr URL -f mkv                    # save as MKV (mp4, mkv, webm, mov, avi, flv): streams are copied, fast
clipr URL -f mp4 -c h264            # MP4 with H.264 video: plays on every device
clipr URL -c av1 -q 1080p           # prefer a codec (h264, h265/hevc, vp9, vp8, av1)
clipr URL -f flac                   # audio only: mp3, m4a, aac, opus, vorbis (ogg), flac, wav
clipr URL -f mp3 --audio-quality 320k
clipr URL -f webm --recode          # force a re-encode when the streams don't fit (slow, uses CPU)
clipr formats                       # list everything Clipr supports
clipr formats URL                   # list every stream a link offers, then pick one:
clipr URL -s 137+140                # advanced: any yt-dlp format selector
```

A codec you ask for wins over resolution (`-c h264` gives the best H.264 even if a bigger VP9 exists).
Converting needs ffmpeg. Without it Clipr saves the site's original format and tells you.
If a format can't hold the video's streams (for example H.264 inside WebM), Clipr says so and suggests `--recode`.

### Short commands (no `python` needed)

| Command | What it does |
|---------|--------------|
| `clipr check` | tells you if a newer Clipr / yt-dlp exists (installs nothing; also `clipr check update`) |
| `clipr update` | update Clipr **and** the yt-dlp engine (do this whenever a site stops working) |
| `clipr doctor` | checks ffmpeg, JavaScript runtime, download folder, and whether updates exist |
| `clipr open` | open the downloads folder |
| `clipr list` | your latest downloads, newest first |
| `clipr formats [URL]` | supported output formats, or every stream a link offers |
| `clipr info URL` | title, duration, available qualities (no download) |
| `clipr audio URL` | audio only (MP3; add `-f flac` etc. for another format) |
| `clipr playlist URL` | whole playlist |
| `clipr batch links.txt` | download every link in a text file (one per line, `#` for comments) |
| `clipr paste` | download the link(s) you just copied (reads the clipboard) |
| `clipr clean` | delete leftovers of interrupted downloads (`.part` files); asks first, `-y` skips the question |
| `clipr version` | show versions |


**`clipr` not found after install?** pip's scripts folder isn't on your PATH (common on Windows).
Use `python -m clipr URL` instead, or run `python -m pip install --user pipx && pipx install clipr-yt`.

**Update:** `clipr update`. If your `clipr version` is older than 2.3.0 it has no `update` yet; run
`python -m pip install -U clipr-yt` once.

## Light on resources

One download at a time, one connection, no thumbnails/subtitles/metadata files, no background
processes. Memory use is a few tens of MB plus whatever ffmpeg needs while merging.

## Development

```bash
git clone https://github.com/NiksheyYadav/Clipr && cd Clipr
pip install -e ".[dev]" && pytest
```

The Flask web UI lives in this repo too (`pip install -r requirements.txt && python app.py`, see
[docs/WEB_APP.md](docs/WEB_APP.md)). It now uses the same yt-dlp engine, so it accepts links from any site.
It listens on `127.0.0.1` only (set `HOST=0.0.0.0` to share it on your network, and only on a network you trust: it has no login),
and refuses links to private/internal addresses (`CLIPR_ALLOW_PRIVATE=1` to allow). Set `CLIPR_CORS_ORIGINS` if a separate front-end needs API access.
The serverless copy in `api/index.py` (Vercel) is still the old YouTube-only version.

**Pages with a "Download Now" button or a captcha/bot check** can't be fetched automatically. Download those in
your browser, or paste the direct video link (`.mp4` / `.m3u8`) into Clipr.

Only download content you have the right to download. MIT licensed.
