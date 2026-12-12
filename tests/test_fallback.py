"""Offline tests for the page-scan fallback."""
from clipr.fallback import extract_media_urls

BASE = "https://example.com/watch/1"


def test_video_and_source_tags_resolve_relative_urls():
    html = '<video src="/v/a.mp4"></video><video><source src="b.webm"></video>'
    assert extract_media_urls(html, BASE) == [
        "https://example.com/v/a.mp4", "https://example.com/watch/b.webm"]


def test_og_video_meta():
    html = '<meta property="og:video:url" content="https://cdn.x.com/clip.mp4?sig=1&amp;t=2">'
    assert extract_media_urls(html, BASE) == ["https://cdn.x.com/clip.mp4?sig=1&t=2"]


def test_escaped_json_urls_and_dedupe():
    html = r'var c={"f":"https:\/\/cdn.x.com\/s\/master.m3u8"};<source src="https://cdn.x.com/s/master.m3u8">'
    assert extract_media_urls(html, BASE) == ["https://cdn.x.com/s/master.m3u8"]


def test_ignores_blob_data_and_plain_links():
    html = '<video src="blob:abc"></video><a href="/download.php?x=1">Download</a><img src="a.png">'
    assert extract_media_urls(html, BASE) == []
