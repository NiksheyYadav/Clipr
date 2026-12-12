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

**`clipr` not found after install?** pip's scripts folder isn't on your PATH (common on Windows).
Use `python -m clipr URL` instead, or run `python -m pip install --user pipx && pipx install clipr-yt`.

**Update the engine** when a site stops working: `pip install -U yt-dlp`.

## Light on resources

One download at a time, one connection, no thumbnails/subtitles/metadata files, no background
processes. Memory use is a few tens of MB plus whatever ffmpeg needs while merging.

## Development

```bash
git clone https://github.com/NiksheyYadav/Clipr && cd Clipr
pip install -e ".[dev]" && pytest
```

The old Flask web UI lives in this repo too (see [docs/WEB_APP.md](docs/WEB_APP.md)); it is still
YouTube-only and has not been moved to yt-dlp yet.

Only download content you have the right to download. MIT licensed.
