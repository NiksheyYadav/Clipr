"""
Clipr CLI - download video or audio from (almost) any website.

Powered by yt-dlp, which supports YouTube plus well over a thousand other
sites (Instagram, X/Twitter, TikTok, Vimeo, Reddit, Facebook, Twitch, ...).
"""
import argparse
import os
import re
import shutil
import sys

from clipr import __version__

DEFAULT_OUTPUT_DIR = os.path.join(os.path.expanduser("~"), "Downloads", "Clipr")

_SCHEME_RE = re.compile(r"^[A-Za-z][A-Za-z0-9+.\-]*:")
_QUALITY_RE = re.compile(r"^(\d{3,4})p?$")


def normalize_url(url):
    """Add https:// to bare links such as 'youtu.be/abc'. Leave 'ytsearch:' etc. alone."""
    url = url.strip()
    if not _SCHEME_RE.match(url):
        url = "https://" + url
    return url


def parse_quality(value):
    """Turn '720p' / '720' into the integer 720. Raises argparse error on junk."""
    match = _QUALITY_RE.match(value.strip().lower())
    if not match:
        raise argparse.ArgumentTypeError(
            f"invalid quality '{value}' (use e.g. 1080p, 720p, 480p)"
        )
    return int(match.group(1))


def format_duration(seconds):
    if not seconds:
        return "unknown"
    hours, rem = divmod(int(seconds), 3600)
    minutes, secs = divmod(rem, 60)
    return f"{hours}:{minutes:02d}:{secs:02d}" if hours else f"{minutes}:{secs:02d}"


def select_format(quality, audio_only, have_ffmpeg):
    """Pick a yt-dlp format string.

    Without ffmpeg we can't merge separate video+audio streams, so we ask for a
    single pre-muxed file instead (lower max quality on some sites, but it works).
    """
    if audio_only:
        return "bestaudio/best"
    cap = f"[height<={quality}]" if quality else ""
    if have_ffmpeg:
        return f"bv*{cap}+ba/b{cap}/b"
    return f"b{cap}/b"


def detect_js_runtimes():
    """Find JavaScript runtimes on PATH for yt-dlp (YouTube needs one).

    yt-dlp only auto-enables Deno, so we opt in whichever of Deno/Node/Bun is installed.
    """
    found = {}
    for name in ("deno", "node", "bun"):
        path = shutil.which(name)
        if path:
            found[name] = {"path": path}
    return found


def build_options(output_dir, quality=None, audio_only=False, playlist=False,
                  cookies_from_browser=None, have_ffmpeg=None,
                  progress_hook=None, saved_files=None, js_runtimes=None):
    """Build the yt-dlp options dict (pure function, no network)."""
    if have_ffmpeg is None:
        have_ffmpeg = shutil.which("ffmpeg") is not None

    single = "%(title).150B [%(id)s].%(ext)s"
    nested = "%(playlist_title).100B/%(playlist_index)03d - %(title).150B [%(id)s].%(ext)s"

    opts = {
        "format": select_format(quality, audio_only, have_ffmpeg),
        "outtmpl": {
            "default": os.path.join(output_dir, single),
            "pl_video": os.path.join(output_dir, nested),
        },
        # A watch?v=..&list=.. link means "this video" unless -p is given.
        "noplaylist": not playlist,
        "quiet": True,
        "no_warnings": True,
        "noprogress": True,
        "retries": 5,
        "fragment_retries": 5,
        "restrictfilenames": False,
        "windowsfilenames": os.name == "nt",
        # Stay light: one connection at a time, no extras written to disk.
        "concurrent_fragment_downloads": 1,
        "writethumbnail": False,
        "writeinfojson": False,
        "writesubtitles": False,
    }
    if js_runtimes:
        opts["js_runtimes"] = js_runtimes
    if have_ffmpeg and not audio_only:
        opts["merge_output_format"] = "mp4"
    if audio_only and have_ffmpeg:
        opts["postprocessors"] = [{
            "key": "FFmpegExtractAudio",
            "preferredcodec": "mp3",
            "preferredquality": "0",
        }]
    if cookies_from_browser:
        opts["cookiesfrombrowser"] = (cookies_from_browser,)
    if progress_hook:
        opts["progress_hooks"] = [progress_hook]
    if saved_files is not None:
        opts["post_hooks"] = [saved_files.append]
    return opts


def make_progress_hook():
    """A tiny dependency-free progress printer."""
    state = {"last": -1, "title": None}
    interactive = sys.stdout.isatty()

    def hook(d):
        if d.get("status") != "downloading":
            return
        info = d.get("info_dict") or {}
        title = info.get("title")
        if title and title != state["title"]:
            state["title"] = title
            state["last"] = -1
            print(f"\n⬇️  {title}")
        total = d.get("total_bytes") or d.get("total_bytes_estimate")
        done = d.get("downloaded_bytes") or 0
        if not total:
            return
        pct = done * 100 / total
        step = int(pct) if interactive else int(pct // 10) * 10
        if step == state["last"]:
            return
        state["last"] = step
        speed = d.get("speed")
        speed_s = f"{speed / 1048576:.1f} MiB/s" if speed else "-- MiB/s"
        eta = d.get("eta")
        eta_s = f"{int(eta) // 60:02d}:{int(eta) % 60:02d}" if eta is not None else "--:--"
        line = f"   {pct:5.1f}%  {speed_s:>11}  ETA {eta_s}"
        if interactive:
            print("\r" + line, end="", flush=True)
        else:
            print(line, flush=True)

    return hook


def show_info(url, cookies_from_browser=None):
    """Print metadata without downloading."""
    import yt_dlp

    opts = {"quiet": True, "no_warnings": True, "noplaylist": True, "skip_download": True}
    runtimes = detect_js_runtimes()
    if runtimes:
        opts["js_runtimes"] = runtimes
    if cookies_from_browser:
        opts["cookiesfrombrowser"] = (cookies_from_browser,)
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=False)
    print(f"{'─' * 50}")
    print(f"📺 Title:    {info.get('title')}")
    print(f"👤 Uploader: {info.get('uploader') or info.get('channel') or 'unknown'}")
    print(f"⏱️  Duration: {format_duration(info.get('duration'))}")
    print(f"🌐 Site:     {info.get('extractor_key') or info.get('extractor')}")
    heights = sorted({f['height'] for f in info.get('formats', []) if f.get('height')}, reverse=True)
    if heights:
        print(f"🎞️  Qualities: {', '.join(f'{h}p' for h in heights[:8])}")
    print(f"{'─' * 50}")


def _try_page_fallback(url, opts, yt_dlp):
    """yt-dlp has no extractor for this page: look for embedded video links and try them."""
    from clipr.fallback import candidate_urls
    from yt_dlp.utils import DownloadError

    candidates = candidate_urls(url)
    if not candidates:
        return None
    print(f"ℹ️  No extractor for this site; found {len(candidates)} video link(s) in the page, trying them...")
    for cand in candidates:
        o = dict(opts)
        o["http_headers"] = {"Referer": url}
        try:
            with yt_dlp.YoutubeDL(o) as ydl:
                return ydl.download([cand])
        except DownloadError:
            continue
    return None


def download(url, output_dir, quality, audio_only, playlist, cookies_from_browser):
    """Download one URL. Returns a process exit code (0 = success)."""
    import yt_dlp
    from yt_dlp.utils import DownloadError

    have_ffmpeg = shutil.which("ffmpeg") is not None
    if audio_only and not have_ffmpeg:
        print("⚠️  ffmpeg not found: saving audio in its original format instead of MP3.\n"
              "    Install ffmpeg to get real MP3 files.")
    elif not have_ffmpeg:
        print("⚠️  ffmpeg not found: downloading a single pre-merged file "
              "(may be lower than the best quality). Install ffmpeg for best quality.")

    runtimes = detect_js_runtimes()
    if not runtimes and re.search(r"(youtube\.com|youtu\.be)", url):
        print("⚠️  No JavaScript runtime found: YouTube downloads may fail (HTTP 403).\n"
              "    Install Node.js (https://nodejs.org) or run: pip install -U \"clipr-yt[deno]\"")

    os.makedirs(output_dir, exist_ok=True)
    saved = []
    opts = build_options(output_dir, quality, audio_only, playlist, cookies_from_browser,
                         have_ffmpeg, make_progress_hook(), saved, runtimes)
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            code = ydl.download([url])
    except DownloadError as exc:
        code = None
        if "Unsupported URL" in str(exc):
            code = _try_page_fallback(url, opts, yt_dlp)
        if code is None:
            print(f"\n❌ {str(exc).replace('ERROR: ', '', 1)}")
            if "Unsupported URL" in str(exc):
                print("   No downloadable video was found in that page's HTML. If the video only appears after\n"
                      "   you click a button or pass a bot check, download it in your browser or paste the\n"
                      "   direct video link (.mp4 / .m3u8).")
            return 1
    print()
    for path in saved:
        print(f"✅ Saved: {path}")
    if code:
        print("❌ Some downloads failed.")
        return 1
    if not saved:
        print("⚠️  Nothing was downloaded.")
        return 1
    return 0


def self_update():
    """`clipr update`: upgrade Clipr and its yt-dlp engine with pip."""
    import subprocess

    cmd = [sys.executable, "-m", "pip", "install", "--upgrade", "clipr-yt"]
    print(f"🔄 Updating: {' '.join(cmd)}")
    if os.name == "nt":
        # Windows can't replace clipr.exe while it is running, so let pip run in its own
        # window after we exit.
        subprocess.Popen(cmd + ["--no-cache-dir"], creationflags=subprocess.CREATE_NEW_CONSOLE)
        print("   Update started in a new window. When it finishes, run: clipr --version")
        return 0
    code = subprocess.call(cmd)
    if code == 0:
        print("✅ Updated. Run: clipr --version")
    else:
        print("❌ Update failed. Try manually: python -m pip install -U clipr-yt")
    return code


def main(argv=None):
    parser = argparse.ArgumentParser(
        prog="clipr",
        description="🎬 Clipr - Grab any video. Instantly. (YouTube, Instagram, X, TikTok, Vimeo, and 1000+ more sites)",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  clipr https://youtube.com/watch?v=xyz            Best quality video
  clipr https://vimeo.com/12345 -q 720p            Cap at 720p
  clipr https://x.com/user/status/123              Any supported site
  clipr https://youtube.com/watch?v=xyz -a         Audio only (MP3)
  clipr https://youtube.com/playlist?list=xyz      Whole playlist
  clipr URL --info                                 Show details, don't download
  clipr update                                     Update Clipr to the latest version

Saves to ~/Downloads/Clipr unless you pass -o.
""",
    )
    parser.add_argument("url", nargs="?", help="link to any video page")
    parser.add_argument("-o", "--output", default=DEFAULT_OUTPUT_DIR,
                        help=f"output directory (default: {DEFAULT_OUTPUT_DIR})")
    parser.add_argument("-q", "--quality", type=parse_quality, default=None, metavar="HEIGHT",
                        help="max video height, e.g. 1080p, 720p (default: best)")
    parser.add_argument("-a", "--audio-only", action="store_true",
                        help="download audio only (MP3 when ffmpeg is installed)")
    parser.add_argument("-p", "--playlist", action="store_true",
                        help="download the whole playlist when a link has both a video and a list")
    parser.add_argument("--info", action="store_true",
                        help="show title, duration and qualities without downloading")
    parser.add_argument("--cookies-from-browser", metavar="BROWSER", default=None,
                        help="use login cookies from a browser (chrome, firefox, edge, ...) "
                             "for sites that need sign-in or show a bot check")
    parser.add_argument("-U", "--update", action="store_true", help="update Clipr (same as: clipr update)")
    parser.add_argument("--version", action="store_true", help="show versions and exit")
    args = parser.parse_args(argv)

    if args.update or (args.url or "").lower() == "update":
        return self_update()

    if args.version:
        try:
            import yt_dlp.version
            engine = yt_dlp.version.__version__
        except ImportError:
            engine = "not installed"
        print(f"Clipr {__version__} (yt-dlp {engine})")
        return 0

    if not args.url:
        parser.print_help()
        print("\n❌ Please provide a video URL.")
        return 2

    try:
        import yt_dlp  # noqa: F401
    except ImportError:
        print("❌ yt-dlp is not installed. Run: pip install -U clipr-yt")
        return 1

    url = normalize_url(args.url)
    try:
        if args.info:
            show_info(url, args.cookies_from_browser)
            return 0
        return download(url, os.path.expanduser(args.output), args.quality,
                        args.audio_only, args.playlist, args.cookies_from_browser)
    except KeyboardInterrupt:
        print("\n⏹️  Cancelled.")
        return 130
    except Exception as exc:  # yt-dlp raises DownloadError/ExtractorError for bad links
        print(f"\n❌ {str(exc).replace('ERROR: ', '', 1)}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
