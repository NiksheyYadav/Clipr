# Clipr fix summary (2026-12-12)

> **Update (later the same day):** 2.1.0 was published to PyPI. Then added v2.2.0 changes (not yet published):
> page-scan fallback for sites yt-dlp has no extractor for, and the local web UI moved to yt-dlp (any site).
> `api/index.py` (Vercel serverless) is still the old pytubefix/YouTube-only code.

## 1. Why "the command didn't work in the terminal"

**Root cause (reproduced):** the **2.0.0** release on PyPI is broken. Its console script is
`clipr = cli:main`, but the 2.0.0 wheel contains only `api/`, `services/`, `utils/` and **no `cli.py`**
(setuptools `include = ["*"]` packaged folders, not the top-level module). Installing it and running
`clipr` gives:

```
ModuleNotFoundError: No module named 'cli'
```

Commit `ed4440b` ("token fixes") already corrected this in **2.0.1** by adding a real `clipr/` package with
`clipr.cli:main`. 2.0.1 is on PyPI and is byte-identical to `dist/clipr_yt-2.0.1-*.whl` (same sha256).
So if your laptop still has 2.0.0 installed, `pip install -U clipr-yt` is enough to get a working command.

**PyPI token:** I found **no PyPI token anywhere** in the working tree or git history (searched for
`pypi-…`, `TWINE_*`, `.pypirc`, `__token__`), and the repo has no CI publish workflow. Both 2.0.0 and 2.0.1
exist on PyPI, so uploads worked at some point. The "token fixes" commits are about **YouTube PO tokens**
(`po_token.py`), not PyPI. I can't see your PyPI account, so if an upload fails with 403, create a new
project-scoped API token on pypi.org and use username `__token__`.

Other packaging problems found and fixed in `pyproject.toml`:
- `license = "MIT"` (SPDX string) needs setuptools>=77 but the build only required >=61 → build requirement raised.
- `package-data` pointed at a `static/` folder that doesn't exist inside the package → removed.
- Version was duplicated in 3 places (`pyproject`, `__init__`, CLI `--version`) → single source `clipr/__init__.py`.
- `requires-python >=3.8` but current yt-dlp needs newer → now `>=3.9` (pip picks a compatible yt-dlp).

## 2. What changed (all-site downloader)

- `clipr/cli.py` rewritten on **yt-dlp**: YouTube + 1000+ sites + direct video links.
- Dependencies: `yt-dlp[default]` only (pytubefix and tqdm dropped). Optional: `[deno]`, `[web]`, `[dev]`.
- Light on resources: single connection, one download at a time, no thumbnails/subtitles/metadata, no threads;
  ffmpeg optional (falls back to one pre-merged file / original audio format and warns).
- Auto-detects Node/Deno/Bun for YouTube (current yt-dlp only enables Deno by default).
- New flags: `--info`, `-p`, `--cookies-from-browser`, `-q` takes any height. Exit codes: 0 ok / 1 failed / 2 usage.
- `python -m clipr` works even when the `clipr` script isn't on PATH.
- Version bumped to **2.1.0**; new short `README.md` (old one moved to `docs/WEB_APP.md`); CHANGELOG, `.gitignore`, `tests/`.

## 3. What I verified (and what I could not)

| Check | Result |
|---|---|
| Reproduce 2.0.0 failure in clean venv | ✅ `ModuleNotFoundError: cli` |
| Build sdist+wheel, `twine check` | ✅ passed; wheel contains `clipr/{__init__,__main__,cli}.py`, entry point `clipr.cli:main` |
| Clean-venv `pip install` → `clipr --version`, `python -m clipr --version` | ✅ `Clipr 2.1.0 (yt-dlp 2026.12.06)` |
| Offline tests (`pytest`) | ✅ 15 passed |
| Non-YouTube download (direct `.mp4` link) | ✅ valid file, video+audio streams (ffprobe) |
| `--info` on Wikimedia Commons | ✅ title/duration/qualities |
| Bad link | ✅ readable error, exit code 1 |
| **YouTube actual download** | ❌ **not verified.** From this cloud sandbox YouTube answers 403 / "confirm you're not a bot" (datacenter IP). Stock `yt-dlp` fails identically, so it's not Clipr-specific. JS-challenge solving with Node *did* run. **Please test on your laptop.** |
| Vimeo | that specific video required login; not a Clipr issue |
| MP3 conversion, playlists, Windows/macOS | not tested |

## 4. Things for you to decide (I did not touch these)

1. **Publishing:** nothing was published, no tag/release created. When ready:
   `python -m build && twine check dist/* && twine upload dist/clipr_yt-2.1.0*`
   (clear old files out of `dist/` first). Consider yanking 2.0.0 on PyPI since it's broken.
2. **`po_token.py`** has a YouTube PO token + visitor data committed in a public repo. Unused by the new CLI;
   suggest deleting it (they expire anyway).
3. **Tracked junk:** `dist/`, `clipr_yt.egg-info/`, `__pycache__/` and a 24 MB `downloads/*.mp4` are committed.
   `.gitignore` now stops new ones; run `git rm -r --cached` on them if you want them gone.
4. **No `LICENSE` file** although pyproject/README say MIT.
5. **Web UI (`app.py`, `youtube_downloader.py`, Vercel/Railway files) is still pytubefix / YouTube-only.**
   Moving it to yt-dlp is the natural next step; I limited this change to the CLI package you install from PyPI.
