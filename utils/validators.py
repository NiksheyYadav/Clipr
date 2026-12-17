"""
Input validation utilities for YTSave
"""
from __future__ import annotations

import re
import os


def is_valid_video_url(url: str) -> bool:
    """Accept any http(s) link (or a bare domain/path). yt-dlp decides if it is downloadable."""
    url = (url or "").strip()
    if not url or " " in url:
        return False
    if re.match(r'^[A-Za-z][A-Za-z0-9+.\-]*://', url):
        return url.lower().startswith(("http://", "https://"))
    return bool(re.match(r'^[\w-]+(\.[\w-]+)+(/|$|\?)', url))


def is_public_url(url: str) -> bool:
    """Reject links that point at this machine / private networks (SSRF guard for public deployments).

    Set CLIPR_ALLOW_PRIVATE=1 to disable (e.g. downloading from a server on your own LAN).
    Note: this checks the host you typed; a public site that redirects inward is not caught here.
    """
    import ipaddress
    import socket
    from urllib.parse import urlparse
    if os.environ.get("CLIPR_ALLOW_PRIVATE") == "1":
        return True
    u = url if "://" in url else "https://" + url
    host = urlparse(u).hostname
    if not host:
        return False
    try:
        addrs = {ai[4][0] for ai in socket.getaddrinfo(host, None)}
    except socket.gaierror:
        return True  # unresolvable: let the downloader report the real error
    for a in addrs:
        ip = ipaddress.ip_address(a.split("%")[0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast or ip.is_unspecified:
            return False
    return True


# Backwards-compatible name used by older code.
is_valid_youtube_url = is_valid_video_url


def is_playlist_url(url: str) -> bool:
    """Check if URL is a YouTube playlist."""
    return bool(re.match(r'^(https?://)?(www\.)?youtube\.com/playlist\?list=[\w-]+', url))


def extract_video_id(url: str) -> str | None:
    """Extract video ID from YouTube URL."""
    patterns = [
        r'youtube\.com/watch\?v=([\w-]{11})',
        r'youtube\.com/shorts/([\w-]{11})',
        r'youtu\.be/([\w-]{11})',
    ]
    for pattern in patterns:
        match = re.search(pattern, url)
        if match:
            return match.group(1)
    return None


def sanitize_filename(filename: str) -> str:
    """
    Sanitize filename by removing or replacing invalid characters.
    """
    # Remove or replace invalid characters
    invalid_chars = '<>:"/\\|?*'
    for char in invalid_chars:
        filename = filename.replace(char, '_')
    
    # Remove control characters and leading/trailing whitespace
    filename = ''.join(c for c in filename if ord(c) >= 32)
    filename = filename.strip()
    
    # Limit filename length
    max_length = 200
    if len(filename) > max_length:
        name, ext = os.path.splitext(filename)
        filename = name[:max_length - len(ext)] + ext
    
    return filename or "download"


def validate_quality(quality: str, available: list) -> str:
    """Validate and return the best matching quality."""
    if quality in available:
        return quality
    # Return highest available quality
    return available[0] if available else None


def format_duration(seconds: int) -> str:
    """Format duration in seconds to HH:MM:SS or MM:SS."""
    hours, remainder = divmod(seconds, 3600)
    minutes, secs = divmod(remainder, 60)
    
    if hours > 0:
        return f"{hours}:{minutes:02d}:{secs:02d}"
    return f"{minutes}:{secs:02d}"


def format_file_size(bytes_size: int) -> str:
    """Format file size to human readable format."""
    for unit in ['B', 'KB', 'MB', 'GB']:
        if bytes_size < 1024:
            return f"{bytes_size:.1f} {unit}"
        bytes_size /= 1024
    return f"{bytes_size:.1f} TB"
