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
import time

from clipr import __version__, commands, formats

DEFAULT_OUTPUT_DIR = os.path.join(os.path.expanduser("~"), "Downloads", "Clipr")

_SCHEME_RE = re.compile(r"^[A-Za-z][A-Za-z0-9+.\-]*:")
_QUALITY_RE = re.compile(r"^(\d{3,4})p?$")


_NET_MARKERS = ("11001", "getaddrinfo failed", "name or service not known", "temporary failure in name resolution",
                "nodename nor servname", "no address associated", "failed to resolve", "name resolution")


def explain_error(message, url=None):
    """Turn raw yt-dlp/network errors into something a person can act on."""
    clean = str(message).replace("ERROR: ", "", 1)
    low = clean.lower()
    if any(m in low for m in _NET_MARKERS):
        from urllib.parse import urlparse
        host = urlparse(url or "").hostname or "that website"
        return (f"Can't find '{host}' on the internet (DNS error 11001 / getaddrinfo failed).\n"
                "   Try, in order:\n"
                "   1. Check the link for typos, and that it opens in your browser.\n"
                "   2. Check your internet. Turn VPN / proxy / 'data saver' off, or try another network (mobile hotspot).\n"
                "   3. Some networks or ISPs block sites: switch your DNS to 8.8.8.8 / 1.1.1.1.\n"
                "   4. Run: clipr doctor")
    return clean


def looks_like_link(text):
    """A link has a dot, slash or colon (example.com, youtu.be/x, ytsearch:...). A bare word like
    'updat' is almost certainly a mistyped command, not a website."""
    return any(ch in text for ch in "./:")


def unknown_command_message(word):
    import difflib
    close = difflib.get_close_matches(word.lower(), COMMANDS, n=1, cutoff=0.6)
    hint = f" Did you mean: clipr {close[0]}" if close else ""
    return (f"'{word}' is not a link and not a Clipr command.{hint}\n"
            f"   Commands: {', '.join(c for c in COMMANDS if c != 'help')}\n"
            "   Links look like https://site.com/video. See: clipr help")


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
                  progress_hook=None, saved_files=None, js_runtimes=None,
                  fmt=None, codec=None, audio_quality=None, select=None, recode=False):
    """Build the yt-dlp options dict (pure function, no network).

    fmt:   output container (mp4, mkv, webm, mov, avi, flv) or audio format (mp3, m4a, flac, ...)
    codec: preferred video codec (h264, h265, vp9, vp8, av1)
    select: raw yt-dlp format selector (overrides the automatic choice)
    recode: re-encode to the container instead of just copying streams (slow)
    """
    if have_ffmpeg is None:
        have_ffmpeg = shutil.which("ffmpeg") is not None
    kind, norm = formats.classify(fmt) if fmt else (None, None)
    audio_format = norm if kind == "audio" else "mp3"
    audio_only = audio_only or kind == "audio"
    container = norm if kind == "video" and not audio_only else None

    # Kept short on purpose: Windows paths break at 260 characters (folder + playlist + title + id + ext).
    single = "%(title).120B [%(id)s].%(ext)s"
    nested = "%(playlist_title).60B/%(playlist_index)03d - %(title).100B [%(id)s].%(ext)s"

    opts = {
        "format": select or (formats.audio_selector(audio_format, have_ffmpeg) if audio_only
                             else select_format(quality, audio_only, have_ffmpeg)),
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
        opts["merge_output_format"] = container or "mp4"
        if container:
            # Remux = copy the streams into the new container (fast, lossless). Recode = re-encode (slow).
            opts.setdefault("postprocessors", []).append(
                {"key": "FFmpegVideoConvertor" if recode else "FFmpegVideoRemuxer",
                 "preferedformat": container})
    if not audio_only:
        sort = formats.video_sort(container, codec)
        if sort:
            opts["format_sort"] = sort
    if audio_only and have_ffmpeg:
        pp = {"key": "FFmpegExtractAudio", "preferredcodec": audio_format}
        if audio_format not in formats.LOSSLESS_AUDIO:
            pp["preferredquality"] = audio_quality or "0"
        opts["postprocessors"] = [pp]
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


def _remove_broken_outputs(output_dir, fmt, since):
    """After a failed convert, delete the half-written *.<fmt> file(s) created during this run."""
    ext = "." + fmt.lower()
    for root, _dirs, names in os.walk(output_dir):
        for name in names:
            full = os.path.join(root, name)
            try:
                if name.lower().endswith(ext) and os.path.getmtime(full) >= since:
                    os.remove(full)
            except OSError:
                pass


def download(url, output_dir, quality, audio_only, playlist, cookies_from_browser, **extra):
    """Download one URL. Returns a process exit code (0 = success)."""
    import yt_dlp
    from yt_dlp.utils import DownloadError

    have_ffmpeg = shutil.which("ffmpeg") is not None
    fmt = extra.get("fmt")
    if fmt and not have_ffmpeg and formats.classify(fmt)[0] == "video" and not audio_only:
        print(f"⚠️  ffmpeg not found: can't convert to {fmt.upper()}; saving in the site's original format.")
    if fmt and not have_ffmpeg and (audio_only or formats.classify(fmt)[0] == "audio") \
            and formats.NATIVE_AUDIO_EXT.get(formats.classify(fmt)[1]) is None:
        print(f"⚠️  ffmpeg not found: can't make {fmt.upper()} files; saving the original audio format.")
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
    started = time.time() - 2
    opts = build_options(output_dir, quality, audio_only, playlist, cookies_from_browser,
                         have_ffmpeg, make_progress_hook(), saved, runtimes, **extra)
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            code = ydl.download([url])
    except DownloadError as exc:
        code = None
        low = str(exc).lower()
        if extra.get("fmt") and any(k in low for k in ("remux", "postprocessing", "conversion failed", "ffmpeg")):
            _remove_broken_outputs(output_dir, extra["fmt"], started)
            how = "" if extra.get("recode") else "Add --recode to convert it (slower, uses CPU), or "
            print(f"\n❌ Couldn't make a {extra['fmt'].upper()} file from this video's streams as they are.\n"
                  f"   {how}pick another format (mkv holds almost anything). "
                  f"The original download was kept in: {output_dir}")
            return 1
        if "Unsupported URL" in str(exc):
            code = _try_page_fallback(url, opts, yt_dlp)
        if code is None:
            print(f"\n❌ {explain_error(exc, url)}")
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


def run_batch(args, output_dir):
    """clipr batch links.txt: download every link in the file, one after another."""
    if not args.url:
        print("❌ Usage: clipr batch links.txt   (one link per line)")
        return 2
    try:
        links = commands.read_links(args.url)
    except OSError as exc:
        print(f"❌ Can't read {args.url}: {exc}")
        return 1
    if not links:
        print("❌ No links found in that file.")
        return 1
    try:
        import yt_dlp  # noqa: F401
    except ImportError:
        print("❌ yt-dlp is not installed. Run: clipr update")
        return 1
    failed = []
    for i, link in enumerate(links, 1):
        print(f"\n━━━ [{i}/{len(links)}] {link}")
        try:
            code = download(normalize_url(link), output_dir, args.quality, args.audio_only,
                            args.playlist, args.cookies_from_browser, **format_extras(args))
        except KeyboardInterrupt:
            print("\n⏹️  Cancelled.")
            return 130
        if code:
            failed.append(link)
    print(f"\n✅ {len(links) - len(failed)} done, ❌ {len(failed)} failed")
    for link in failed:
        print(f"   failed: {link}")
    return 1 if failed else 0


def run_paste(args, output_dir):
    """clipr paste: download whatever link(s) are on the clipboard."""
    text = commands.clipboard_text()
    if text is None:
        print("❌ No clipboard tool found (Linux: install xclip, xsel or wl-clipboard). "
              "Use: clipr URL")
        return 1
    links = commands.find_urls(text)
    if not links:
        print("❌ No link found on the clipboard. Copy a video link first, then run: clipr paste")
        return 1
    print(f"📋 {len(links)} link(s) from clipboard:")
    for link in links:
        print(f"   {link}")
    import tempfile
    with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False, encoding="utf-8") as fh:
        fh.write("\n".join(links))
    try:
        args.url = fh.name
        return run_batch(args, output_dir)
    finally:
        try:
            os.remove(fh.name)
        except OSError:
            pass


def format_extras(args):
    """Keyword options for download()/build_options() from parsed CLI args."""
    return dict(fmt=args.format, codec=args.codec, audio_quality=args.audio_quality,
                select=args.select, recode=args.recode)


def show_formats(url, cookies_from_browser=None):
    """List every stream a link offers (id, container, resolution, codecs, size)."""
    import yt_dlp

    opts = {"quiet": True, "no_warnings": True, "noplaylist": True, "skip_download": True}
    runtimes = detect_js_runtimes()
    if runtimes:
        opts["js_runtimes"] = runtimes
    if cookies_from_browser:
        opts["cookiesfrombrowser"] = (cookies_from_browser,)
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=False)
    if info.get("_type") == "playlist":
        info = next((e for e in info.get("entries") or [] if e), info)
    rows = info.get("formats") or []
    print(f"📺 {info.get('title')}\n")
    print(f"{'ID':<12}{'EXT':<6}{'RESOLUTION':<12}{'FPS':<5}{'VIDEO':<14}{'AUDIO':<14}{'SIZE':>10}")
    for f in rows:
        v = (f.get("vcodec") or "none").split(".")[0]
        a = (f.get("acodec") or "none").split(".")[0]
        size = f.get("filesize") or f.get("filesize_approx")
        res = f.get("resolution") or ("audio only" if v == "none" else "?")
        print(f"{str(f.get('format_id'))[:11]:<12}{str(f.get('ext'))[:5]:<6}{str(res)[:11]:<12}"
              f"{str(f.get('fps') or '')[:4]:<5}{('-' if v == 'none' else v)[:13]:<14}"
              f"{('-' if a == 'none' else a)[:13]:<14}{(f'{size / 1048576:.1f} MB' if size else ''):>10}")
    print("\nPick one with:  clipr URL -s ID   (join video+audio with +, e.g. -s 137+140)")


COMMANDS = ("update", "doctor", "open", "list", "version", "info", "audio", "playlist", "batch", "paste", "clean", "check", "formats", "help")


def main(argv=None):
    # A redirected/legacy console (cp1252) can't print emoji: replace instead of crashing.
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(errors="replace")
        except (AttributeError, ValueError):
            pass
    argv = list(sys.argv[1:] if argv is None else argv)
    command = None
    if argv and argv[0].lower() in COMMANDS:
        command = argv.pop(0).lower()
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
  clipr URL -f mkv                                 Save as MKV (mp4 webm mov avi flv)
  clipr URL -f flac                                Audio as FLAC (mp3 m4a opus wav aac vorbis)
  clipr URL -c av1                                 Prefer a video codec (h264 h265 vp9 av1)

Handy commands (no need to type python):
  clipr check             is a newer version available? (installs nothing)
  clipr update            update Clipr + the yt-dlp engine
  clipr doctor            check ffmpeg / JavaScript runtime / folder / updates
  clipr open              open the downloads folder
  clipr list              show your latest downloads
  clipr info URL          details + available qualities        (same as URL --info)
  clipr formats [URL]     supported output formats, or every stream a link offers
  clipr audio URL         audio only (MP3)                     (same as URL -a)
  clipr playlist URL      whole playlist                       (same as URL -p)
  clipr batch links.txt   download every link in a text file (one per line, # = comment)
  clipr paste             download the link(s) you just copied (clipboard)
  clipr clean             delete leftovers of interrupted downloads (.part files)
  clipr version           show versions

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
    parser.add_argument("-f", "--format", type=formats.parse_format, default=None, metavar="FORMAT",
                        help="output format. Video: mp4 mkv webm mov avi flv. Audio: mp3 m4a aac opus vorbis flac wav")
    parser.add_argument("-c", "--codec", type=formats.parse_codec, default=None, metavar="CODEC",
                        help="preferred video codec: h264, h265, vp9, vp8, av1")
    parser.add_argument("--audio-quality", type=formats.parse_audio_quality, default=None, metavar="Q",
                        help="audio quality: 0-10 (0 = best) or bitrate like 192k, 320k")
    parser.add_argument("--recode", action="store_true",
                        help="re-encode to the chosen video format instead of copying streams (slow, uses CPU)")
    parser.add_argument("-s", "--select", default=None, metavar="SELECTOR",
                        help="advanced: any yt-dlp format selector, e.g. 137+140 or bv*[fps>30]+ba")
    parser.add_argument("-p", "--playlist", action="store_true",
                        help="download the whole playlist when a link has both a video and a list")
    parser.add_argument("--info", action="store_true",
                        help="show title, duration and qualities without downloading")
    parser.add_argument("--cookies-from-browser", metavar="BROWSER", default=None,
                        help="use login cookies from a browser (chrome, firefox, edge, ...) "
                             "for sites that need sign-in or show a bot check")
    parser.add_argument("-y", "--yes", action="store_true", help="don't ask for confirmation (used by: clipr clean)")
    parser.add_argument("--check", action="store_true", help="only check whether an update exists (with: update)")
    parser.add_argument("-U", "--update", action="store_true", help="update Clipr (same as: clipr update)")
    parser.add_argument("--version", action="store_true", help="show versions and exit")
    args = parser.parse_args(argv)

    output_dir = os.path.expanduser(args.output)

    if command == "check" or ((args.update or command == "update") and args.check):
        return commands.check_updates(__version__)
    if args.update or command == "update":
        return commands.self_update(__version__)
    if args.version or command == "version":
        return commands.show_version(__version__)
    if command == "doctor":
        return commands.doctor(__version__, output_dir)
    if command == "open":
        return commands.open_folder(output_dir)
    if command == "list":
        return commands.list_downloads(output_dir)
    if command == "clean":
        return commands.clean_partials(output_dir, args.yes)
    if command == "paste":
        return run_paste(args, output_dir)
    if command == "help":
        parser.print_help()
        return 0
    if command == "formats" and not args.url:
        print(formats.supported_table())
        return 0
    if args.audio_only and args.format and formats.classify(args.format)[0] == "video":
        print(f"❌ -a (audio only) can't be combined with the video format '{args.format}'. "
              f"Use an audio format: {', '.join(formats.AUDIO_FORMATS)}")
        return 2
    if command == "info":
        args.info = True
    elif command == "audio":
        args.audio_only = True
    elif command == "playlist":
        args.playlist = True
    elif command == "batch":
        return run_batch(args, output_dir)

    if not args.url:
        parser.print_help()
        print("\n❌ Please provide a video URL.")
        return 2

    try:
        import yt_dlp  # noqa: F401
    except ImportError:
        print("❌ yt-dlp is not installed. Run: pip install -U clipr-yt")
        return 1

    if not looks_like_link(args.url):
        print(f"❌ {unknown_command_message(args.url)}")
        return 2

    url = normalize_url(args.url)
    try:
        if command == "formats":
            show_formats(url, args.cookies_from_browser)
            return 0
        if args.info:
            show_info(url, args.cookies_from_browser)
            return 0
        return download(url, output_dir, args.quality,
                        args.audio_only, args.playlist, args.cookies_from_browser,
                        **format_extras(args))
    except KeyboardInterrupt:
        print("\n⏹️  Cancelled.")
        return 130
    except Exception as exc:  # yt-dlp raises DownloadError/ExtractorError for bad links
        print(f"\n❌ {explain_error(exc, url)}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
