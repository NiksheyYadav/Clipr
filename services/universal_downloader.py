"""
Universal downloader for the Clipr web app (yt-dlp: YouTube + 1000+ other sites).

Drop-in replacement for the old pytubefix `YouTubeDownloader`: same
`get_video_info()` / `download_video()` interface and same dataclasses.
"""
import os
import shutil
from dataclasses import dataclass
from typing import Callable, Optional

import yt_dlp
from yt_dlp.utils import DownloadError

from clipr import cli as _cli
from clipr import formats as _formats
from clipr.fallback import candidate_urls
from config import DOWNLOAD_DIR
from utils.validators import is_public_url


@dataclass
class VideoInfo:
    video_id: str
    title: str
    author: str
    duration: int
    duration_formatted: str
    thumbnail_url: str
    views: int
    available_qualities: list
    url: str


@dataclass
class DownloadProgress:
    download_id: str
    status: str  # 'pending', 'downloading', 'merging', 'completed', 'error'
    progress: float  # 0-100
    current_file: str
    speed: str
    eta: str
    message: str


def _first(info):
    """For playlist results use the first entry; otherwise the info itself."""
    if info.get("_type") == "playlist":
        entries = [e for e in (info.get("entries") or []) if e]
        return entries[0] if entries else info
    return info


class UniversalDownloader:
    def __init__(self, output_dir: str = None, progress_callback: Optional[Callable] = None):
        self.output_dir = output_dir or DOWNLOAD_DIR
        self.progress_callback = progress_callback
        os.makedirs(self.output_dir, exist_ok=True)

    # ---------- info ----------
    def _extract(self, url, opts):
        try:
            with yt_dlp.YoutubeDL(opts) as ydl:
                return ydl.extract_info(url, download=False), url
        except DownloadError as exc:
            if "Unsupported URL" not in str(exc):
                raise
        for cand in candidate_urls(url, url_ok=is_public_url):
            try:
                with yt_dlp.YoutubeDL({**opts, "http_headers": {"Referer": url}}) as ydl:
                    return ydl.extract_info(cand, download=False), cand
            except DownloadError:
                continue
        raise DownloadError(
            "No downloadable video found on that page. If the video only appears after a button "
            "click or bot check, paste the direct video link (.mp4 / .m3u8) instead.")

    def get_video_info(self, url: str) -> VideoInfo:
        url = _cli.normalize_url(url)
        opts = {"quiet": True, "no_warnings": True, "noplaylist": True, "skip_download": True,
                "js_runtimes": _cli.detect_js_runtimes() or None}
        opts = {k: v for k, v in opts.items() if v is not None}
        info, _ = self._extract(url, opts)
        first = _first(info)
        heights = sorted({f["height"] for f in first.get("formats", []) if f.get("height")}, reverse=True)
        duration = int(first.get("duration") or 0)
        return VideoInfo(
            video_id=str(first.get("id") or ""),
            title=first.get("title") or info.get("title") or "Untitled",
            author=first.get("uploader") or first.get("channel") or first.get("extractor_key") or "",
            duration=duration,
            duration_formatted=_cli.format_duration(duration),
            thumbnail_url=first.get("thumbnail") or "",
            views=int(first.get("view_count") or 0),
            available_qualities=[f"{h}p" for h in heights] or ["best"],
            url=url,
        )

    # ---------- download ----------
    def download_video(self, url: str, quality: str = None, audio_only: bool = False,
                       download_id: str = "", fmt: str = None, codec: str = None) -> str:
        url = _cli.normalize_url(url)
        try:
            height = _cli.parse_quality(quality) if quality and quality != "best" else None
        except Exception:
            height = None

        try:
            fmt = _formats.parse_format(fmt) if fmt else None
            codec = _formats.parse_codec(codec) if codec else None
        except Exception as exc:
            raise ValueError(str(exc)) from None
        saved = []
        runtimes = _cli.detect_js_runtimes()
        opts = _cli.build_options(self.output_dir, height, audio_only, False, None,
                                  shutil.which("ffmpeg") is not None,
                                  self._hook(download_id), saved, runtimes,
                                  fmt=fmt, codec=codec)
        self._update(download_id, "pending", 0, "Starting download...")
        try:
            with yt_dlp.YoutubeDL(opts) as ydl:
                ydl.download([url])
        except DownloadError as exc:
            if "Unsupported URL" not in str(exc):
                raise
            for cand in candidate_urls(url, url_ok=is_public_url):
                try:
                    with yt_dlp.YoutubeDL({**opts, "http_headers": {"Referer": url}}) as ydl:
                        ydl.download([cand])
                    break
                except DownloadError:
                    continue
            else:
                raise DownloadError(
                    "No downloadable video found on that page. Paste the direct video link "
                    "(.mp4 / .m3u8) or download it in your browser.")
        if not saved:
            raise RuntimeError("Nothing was downloaded.")
        self._update(download_id, "completed", 100, "Download complete!")
        return saved[-1]

    # ---------- progress ----------
    def _hook(self, download_id):
        def hook(d):
            if d.get("status") == "downloading":
                total = d.get("total_bytes") or d.get("total_bytes_estimate")
                pct = (d.get("downloaded_bytes") or 0) * 100 / total if total else 0
                self._update(download_id, "downloading", min(pct, 99.0), "Downloading...",
                             speed=f"{(d.get('speed') or 0) / 1048576:.1f} MiB/s",
                             eta=str(d.get("eta") or ""), current=d.get("filename") or "")
            elif d.get("status") == "finished":
                self._update(download_id, "merging", 99.0, "Finishing up...")
        return hook

    def _update(self, download_id, status, progress, message, speed="", eta="", current=""):
        if self.progress_callback:
            self.progress_callback(DownloadProgress(download_id, status, progress, current,
                                                    speed, eta, message))
