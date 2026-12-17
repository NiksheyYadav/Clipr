"""
Small built-in commands so you never have to type `python -m ...`:

  clipr update      upgrade Clipr + the yt-dlp engine
  clipr doctor      check that everything needed is installed
  clipr open        open the downloads folder
  clipr list        show your latest downloads
  clipr version     show versions (fast, doesn't load the engine)

Everything here is import-light on purpose (no yt-dlp import) so these start instantly.
"""
import os
import platform
import shutil
import subprocess
import sys
import time
from importlib import metadata

PACKAGE = "clipr-yt"
VIDEO_EXTS = {".mp4", ".mkv", ".webm", ".mov", ".m4v", ".avi", ".mp3", ".m4a", ".opus", ".ogg", ".wav", ".flac"}


def installed_version(dist):
    """Version of an installed package without importing it (importing yt-dlp takes ~0.3s)."""
    try:
        return metadata.version(dist)
    except metadata.PackageNotFoundError:
        return None


def latest_version(dist=PACKAGE, timeout=4):
    """Latest version on PyPI, or None when offline / blocked."""
    import json
    import urllib.request
    try:
        with urllib.request.urlopen(f"https://pypi.org/pypi/{dist}/json", timeout=timeout) as resp:
            return json.load(resp)["info"]["version"]
    except Exception:
        return None


def _vkey(v):
    parts = []
    for p in (v or "0").split("."):
        digits = "".join(ch for ch in p if ch.isdigit())
        parts.append(int(digits) if digits else 0)
    return tuple(parts)


# ---------------------------------------------------------------- version
def show_version(clipr_version):
    engine = installed_version("yt-dlp") or "not installed"
    print(f"Clipr {clipr_version} (yt-dlp {engine})")
    return 0


# ---------------------------------------------------------------- update
def update_command():
    """pip command that upgrades Clipr AND yt-dlp (sites break often; the engine matters most)."""
    if "pipx" in sys.prefix.lower().replace("\\", "/").split("/"):
        return ["pipx", "upgrade", "--include-injected", PACKAGE]
    return [sys.executable, "-m", "pip", "install", "--upgrade", "--upgrade-strategy", "eager",
            PACKAGE, "yt-dlp[default]"]


def _is_windows():
    return os.name == "nt"


def windows_update_launcher(cmd):
    """Argument list that runs `cmd` in a NEW console window and keeps it open.

    clipr.exe can't be replaced while it is running, so on Windows we hand pip to a separate Python
    process and exit. Passing the command as a list (no cmd.exe string building) means paths with
    spaces or & need no quoting tricks.
    """
    helper = ("import subprocess, sys; r = subprocess.call(sys.argv[1:]); print(); "
              "print('Done. Run: clipr version' if r == 0 else 'FAILED (exit code %d)' % r); "
              "input('Press Enter to close this window...')")
    return [sys.executable, "-c", helper, *cmd]


def self_update(clipr_version):
    cmd = update_command()
    print(f"Current: Clipr {clipr_version}")
    latest = latest_version()
    if latest and _vkey(latest) <= _vkey(clipr_version):
        print(f"✅ Clipr is already the latest ({latest}). Updating the yt-dlp engine anyway...")
    elif latest:
        print(f"⬆️  New version available: {latest}")
    print(f"🔄 Running: {' '.join(cmd)}")
    if _is_windows():
        subprocess.Popen(windows_update_launcher(cmd), creationflags=getattr(subprocess, "CREATE_NEW_CONSOLE", 0))
        print("   Update started in a new window. When it says Done, run: clipr version")
        return 0
    code = subprocess.call(cmd)
    if code == 0:
        print("✅ Updated. Run: clipr version")
    else:
        print(f"❌ Update failed. Try manually:  {' '.join(cmd)}")
    return code


# ---------------------------------------------------------------- doctor
def doctor(clipr_version, output_dir):
    problems = 0

    def ok(msg):
        print(f"✅ {msg}")

    def warn(msg, fix):
        nonlocal problems
        problems += 1
        print(f"⚠️  {msg}\n     → {fix}")

    print(f"🩺 Clipr doctor  ({platform.system()} {platform.release()})\n")
    ok(f"Python {platform.python_version()}")
    if sys.version_info < (3, 9):
        warn("Python is older than 3.9", "install a newer Python from python.org")

    latest = latest_version()
    if latest is None:
        print("ℹ️  Couldn't check PyPI for updates (offline?)")
    elif _vkey(latest) > _vkey(clipr_version):
        warn(f"Clipr {clipr_version} is outdated (latest {latest})", "run: clipr update")
    else:
        ok(f"Clipr {clipr_version} (up to date)")

    engine = installed_version("yt-dlp")
    if engine:
        ok(f"yt-dlp {engine}")
        latest_engine = latest_version("yt-dlp")
        if latest_engine and _vkey(latest_engine) > _vkey(engine):
            warn(f"yt-dlp {engine} is outdated (latest {latest_engine}); sites change often", "run: clipr update")
    else:
        warn("yt-dlp is not installed", "run: clipr update")

    if latest is None:
        warn("Can't reach pypi.org (DNS / internet problem?)",
             "check internet, turn off VPN/proxy, or set DNS to 8.8.8.8 / 1.1.1.1")

    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg:
        ok(f"ffmpeg: {ffmpeg}")
    else:
        warn("ffmpeg not found (needed for best quality and MP3)",
             "Windows: winget install ffmpeg | macOS: brew install ffmpeg | Linux: sudo apt install ffmpeg")

    runtimes = [n for n in ("deno", "node", "bun") if shutil.which(n)]
    if runtimes:
        ok(f"JavaScript runtime for YouTube: {', '.join(runtimes)}")
    else:
        warn("No JavaScript runtime (YouTube may fail with HTTP 403)",
             'install Node.js from nodejs.org, or: pip install -U "clipr-yt[deno]"')

    try:
        os.makedirs(output_dir, exist_ok=True)
        probe = os.path.join(output_dir, ".clipr_write_test")
        with open(probe, "w") as fh:
            fh.write("ok")
        os.remove(probe)
        ok(f"Download folder is writable: {output_dir}")
    except OSError as exc:
        warn(f"Can't write to {output_dir} ({exc})", "choose another folder with: clipr URL -o FOLDER")

    scripts = os.path.dirname(sys.executable)
    print()
    print("🎉 All good!" if not problems else f"Found {problems} thing(s) to fix (see → hints above).")
    _ = scripts
    return 0 if not problems else 1


# ---------------------------------------------------------------- open / list
def open_folder(path):
    os.makedirs(path, exist_ok=True)
    try:
        if os.name == "nt":
            os.startfile(path)  # noqa: S606 - opens a folder in Explorer
        elif sys.platform == "darwin":
            subprocess.Popen(["open", path])
        else:
            subprocess.Popen(["xdg-open", path])
    except Exception as exc:
        print(f"❌ Couldn't open the folder ({exc}). It is here: {path}")
        return 1
    print(f"📂 {path}")
    return 0


def list_downloads(path, limit=10):
    if not os.path.isdir(path):
        print(f"No downloads yet. Folder: {path}")
        return 0
    files = []
    for root, _dirs, names in os.walk(path):
        for name in names:
            if os.path.splitext(name)[1].lower() in VIDEO_EXTS:
                full = os.path.join(root, name)
                st = os.stat(full)
                files.append((st.st_mtime, st.st_size, os.path.relpath(full, path)))
    if not files:
        print(f"No downloads yet. Folder: {path}")
        return 0
    files.sort(reverse=True)
    print(f"📁 {path}  ({len(files)} file(s), newest first)\n")
    for mtime, size, rel in files[:limit]:
        print(f"  {time.strftime('%d %b %H:%M', time.localtime(mtime))}  {size / 1048576:8.1f} MB  {rel}")
    return 0


# ---------------------------------------------------------------- batch
def read_links(path):
    """Links from a text file: one per line, blank lines and #comments ignored."""
    with open(path, encoding="utf-8-sig") as fh:
        return [ln.strip() for ln in fh if ln.strip() and not ln.strip().startswith("#")]


# ---------------------------------------------------------------- paste
_URL_RE = None


def find_urls(text):
    """All http(s) links in a piece of text, in order, without duplicates."""
    import re
    global _URL_RE
    if _URL_RE is None:
        _URL_RE = re.compile(r"https?://[^\s<>\"']+", re.I)
    seen = []
    for m in _URL_RE.findall(text or ""):
        m = m.rstrip(".,;)]}")
        if m not in seen:
            seen.append(m)
    return seen


def clipboard_text():
    """Text from the system clipboard, or None if no clipboard tool is available."""
    if os.name == "nt":
        cmds = [["powershell", "-NoProfile", "-Command",
                 "[Console]::OutputEncoding = [Text.Encoding]::UTF8; Get-Clipboard -Raw"]]
    elif sys.platform == "darwin":
        cmds = [["pbpaste"]]
    else:
        cmds = [["wl-paste", "--no-newline"], ["xclip", "-selection", "clipboard", "-o"],
                ["xsel", "--clipboard", "--output"]]
    for cmd in cmds:
        if shutil.which(cmd[0]) is None:
            continue
        try:
            out = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=5)
        except (OSError, subprocess.SubprocessError):
            continue
        if out.returncode == 0:
            return out.stdout
    return None


# ---------------------------------------------------------------- clean
# Only yt-dlp's own leftovers. (.tmp/.temp are too generic: other programs use them.)
PARTIAL_SUFFIXES = (".part", ".ytdl")


def _is_partial(name):
    low = name.lower()
    return low.endswith(PARTIAL_SUFFIXES) or ".part-frag" in low


def clean_partials(path, yes=False):
    """Delete leftovers of interrupted downloads (*.part, *.ytdl, ...). Never touches finished files."""
    if not os.path.isdir(path):
        print(f"Nothing to clean. Folder: {path}")
        return 0
    real = os.path.realpath(path)
    if real in (os.path.realpath(os.path.expanduser("~")), os.path.abspath(os.sep),
                os.path.splitdrive(real)[0] + os.sep):
        print(f"❌ Refusing to clean {real}: that's your home folder or a drive root. "
              "Point -o at your Clipr downloads folder.")
        return 2
    print(f"🧹 Folder: {real}")
    found = []
    for root, _dirs, names in os.walk(path):
        for name in names:
            if _is_partial(name):
                full = os.path.join(root, name)
                found.append((full, os.path.getsize(full)))
    if not found:
        print("✨ Nothing to clean: no unfinished downloads.")
        return 0
    total = sum(size for _p, size in found)
    print(f"Found {len(found)} unfinished file(s), {total / 1048576:.1f} MB:")
    for full, size in found[:20]:
        print(f"  {size / 1048576:8.1f} MB  {os.path.relpath(full, path)}")
    if len(found) > 20:
        print(f"  ... and {len(found) - 20} more")
    if not yes:
        if not sys.stdin.isatty():
            print("Run again with -y to delete them.")
            return 1
        if input("Delete them? [y/N] ").strip().lower() not in ("y", "yes"):
            print("Kept.")
            return 0
    removed = 0
    for full, _size in found:
        try:
            os.remove(full)
            removed += 1
        except OSError as exc:
            print(f"  couldn't delete {full}: {exc}")
    print(f"🧹 Deleted {removed} file(s), freed {total / 1048576:.1f} MB.")
    return 0


# ---------------------------------------------------------------- check (no install)
def check_updates(clipr_version):
    """`clipr check`: say whether Clipr / yt-dlp have newer versions. Installs nothing."""
    rows = [("Clipr", PACKAGE, clipr_version), ("yt-dlp", "yt-dlp", installed_version("yt-dlp"))]
    outdated = offline = False
    print("🔎 Checking for updates...\n")
    for label, dist, current in rows:
        latest = latest_version(dist)
        if current is None:
            print(f"⚠️  {label}: not installed")
            outdated = True
        elif latest is None:
            print(f"ℹ️  {label} {current}: couldn't reach PyPI")
            offline = True
        elif _vkey(latest) > _vkey(current):
            print(f"⬆️  {label} {current} → {latest} available")
            outdated = True
        elif _vkey(current) > _vkey(latest):
            print(f"✅ {label} {current} (newer than PyPI's {latest}: a development build)")
        else:
            print(f"✅ {label} {current} (latest)")
    print()
    if outdated:
        print("Run:  clipr update")
    elif offline:
        print("Check your internet connection and try again.")
        return 1
    else:
        print("You're up to date. 🎉")
    return 0
