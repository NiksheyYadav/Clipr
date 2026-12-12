"""
Fallback for pages yt-dlp has no dedicated extractor for.

If a page simply embeds a video (<video src>, <source src>, og:video, or a direct
.mp4/.m3u8/.webm link in its HTML/JSON), we find those URLs so the caller can hand
them to yt-dlp. This does NOT run JavaScript, solve captchas or bypass bot checks:
pages that only reveal the video after a browser challenge need a real browser.
"""
import html
import re
import urllib.error
import urllib.request
from urllib.parse import urljoin, urlparse

MEDIA_EXT = r"(?:mp4|m3u8|webm|mkv|mov|m4v|mpd)"
_META = re.compile(
    r'<meta[^>]+(?:property|name)=["\'](?:og:video(?::secure_url|:url)?|twitter:player:stream)["\'][^>]*>', re.I)
_TAG_SRC = re.compile(r'<(?:video|source)\b[^>]*?\bsrc=["\']([^"\']+)["\']', re.I)
_CONTENT = re.compile(r'content=["\']([^"\']+)["\']', re.I)
_ABS = re.compile(r'https?:(?:\\?/){2}[^\s"\'<>\\]+?\.' + MEDIA_EXT + r'(?:\?[^\s"\'<>\\]*)?', re.I)

MAX_BYTES = 2 * 1024 * 1024
USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"


def extract_media_urls(page_html, base_url):
    """Return media URLs found in the HTML, in page order, without duplicates."""
    found = []

    def add(raw):
        raw = html.unescape(raw.strip()).replace("\\/", "/")
        if not raw or raw.startswith(("data:", "blob:", "javascript:")):
            return
        full = urljoin(base_url, raw)
        if urlparse(full).scheme in ("http", "https") and full not in found:
            found.append(full)

    for tag in _META.findall(page_html):
        m = _CONTENT.search(tag)
        if m:
            add(m.group(1))
    for src in _TAG_SRC.findall(page_html):
        add(src)
    for url in _ABS.findall(page_html):
        add(url)
    return found


class _GuardedRedirects(urllib.request.HTTPRedirectHandler):
    """Refuse redirects to URLs the caller doesn't allow (SSRF guard for public servers)."""

    def __init__(self, url_ok):
        self._url_ok = url_ok

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if self._url_ok and not self._url_ok(newurl):
            raise urllib.error.URLError(f"redirect to a disallowed address: {newurl}")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def candidate_urls(page_url, limit=3, timeout=20, url_ok=None):
    """Download the page (size-capped) and return up to `limit` candidate media URLs.

    url_ok: optional callable(url) -> bool. Servers pass an "is this a public address" check so that
    neither redirects nor links found inside a page can point us at internal addresses.
    """
    req = urllib.request.Request(page_url, headers={"User-Agent": USER_AGENT})
    opener = urllib.request.build_opener(_GuardedRedirects(url_ok))
    try:
        with opener.open(req, timeout=timeout) as resp:
            ctype = resp.headers.get("Content-Type", "")
            if "html" not in ctype and "xml" not in ctype and "json" not in ctype and "text" not in ctype:
                return []
            body = resp.read(MAX_BYTES).decode(resp.headers.get_content_charset() or "utf-8", "replace")
            base = resp.geturl()
    except Exception:
        return []
    found = extract_media_urls(body, base)
    if url_ok:
        found = [u for u in found if url_ok(u)]
    return found[:limit]
