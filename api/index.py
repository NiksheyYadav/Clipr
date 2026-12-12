"""
Clipr - Vercel Serverless Function (yt-dlp, any site)

Self-contained Flask app for Vercel deployment. Returns direct media links; no server-side downloads.
"""
import os
import re
from flask import Flask, request, jsonify, send_file, Response

# Initialize Flask app
app = Flask(__name__)

# ============== Helpers (inline, this file is self-contained) ==============

def is_valid_video_url(url):
    """Accept http(s) links or bare domains; yt-dlp decides if they are downloadable."""
    url = (url or "").strip()
    if not url or " " in url:
        return False
    if re.match(r'^[A-Za-z][A-Za-z0-9+.\-]*://', url):
        return url.lower().startswith(("http://", "https://"))
    return bool(re.match(r'^[\w-]+(\.[\w-]+)+(/|$|\?)', url))


def is_public_url(url):
    """SSRF guard: this runs on a public server, so refuse private/local targets."""
    import ipaddress
    import socket
    from urllib.parse import urlparse
    u = url if "://" in url else "https://" + url
    host = urlparse(u).hostname
    if not host:
        return False
    try:
        addrs = {ai[4][0] for ai in socket.getaddrinfo(host, None)}
    except socket.gaierror:
        return True
    for a in addrs:
        ip = ipaddress.ip_address(a.split("%")[0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast or ip.is_unspecified:
            return False
    return True


def normalize_url(url):
    url = url.strip()
    return url if re.match(r'^[A-Za-z][A-Za-z0-9+.\-]*:', url) else "https://" + url


def format_duration(seconds):
    """Format duration."""
    if not seconds:
        return "0:00"
    hours, remainder = divmod(int(seconds), 3600)
    minutes, secs = divmod(remainder, 60)
    if hours > 0:
        return f"{hours}:{minutes:02d}:{secs:02d}"
    return f"{minutes}:{secs:02d}"


def _extract(url, fmt=None):
    """Run yt-dlp metadata extraction (no download happens on the server)."""
    import yt_dlp
    opts = {"quiet": True, "no_warnings": True, "noplaylist": True, "skip_download": True}
    if fmt:
        opts["format"] = fmt
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=False)
    if info.get("_type") == "playlist":
        entries = [e for e in (info.get("entries") or []) if e]
        if not entries:
            raise ValueError("Playlist is empty")
        info = entries[0]
    return info


def _bad_request(data):
    if not data:
        return jsonify({'error': 'No JSON data provided'}), 400
    url = (data.get('url') or '').strip()
    if not url:
        return jsonify({'error': 'URL is required'}), 400
    if not is_valid_video_url(url):
        return jsonify({'error': 'Please enter a valid link (http/https)'}), 400
    if not is_public_url(url):
        return jsonify({'error': 'Links to private/local addresses are not allowed'}), 400
    return None


# ============== Static Files ==============

@app.route('/')
def index():
    """Serve the main web UI."""
    static_path = os.path.join(os.path.dirname(__file__), '..', 'static', 'index.html')
    if os.path.exists(static_path):
        return send_file(static_path)
    return "<h1>Clipr</h1><p>Static files not found.</p>"


@app.route('/static/<path:filename>')
def serve_static(filename):
    """Serve static files."""
    static_dir = os.path.join(os.path.dirname(__file__), '..', 'static')
    file_path = os.path.join(static_dir, filename)
    if os.path.exists(file_path):
        return send_file(file_path)
    return "Not found", 404


@app.route('/static/css/<path:filename>')
def serve_css(filename):
    """Serve CSS files."""
    css_dir = os.path.join(os.path.dirname(__file__), '..', 'static', 'css')
    file_path = os.path.join(css_dir, filename)
    if os.path.exists(file_path):
        return send_file(file_path, mimetype='text/css')
    return "Not found", 404


@app.route('/static/js/<path:filename>')
def serve_js(filename):
    """Serve JS files."""
    js_dir = os.path.join(os.path.dirname(__file__), '..', 'static', 'js')
    file_path = os.path.join(js_dir, filename)
    if os.path.exists(file_path):
        return send_file(file_path, mimetype='application/javascript')
    return "Not found", 404


# ============== API Endpoints ==============

@app.route('/api/info', methods=['POST'])
def get_video_info():
    """Get video metadata from any supported site."""
    data = request.get_json(silent=True)
    err = _bad_request(data)
    if err:
        return err
    url = normalize_url(data['url'])
    try:
        info = _extract(url)
        heights = sorted({f['height'] for f in info.get('formats', []) if f.get('height')}, reverse=True)
        duration = int(info.get('duration') or 0)
        return jsonify({
            'success': True,
            'video': {
                'id': str(info.get('id') or ''),
                'title': info.get('title') or 'Untitled',
                'author': info.get('uploader') or info.get('channel') or info.get('extractor_key') or '',
                'duration': duration,
                'duration_formatted': format_duration(duration),
                'thumbnail': info.get('thumbnail') or '',
                'views': int(info.get('view_count') or 0),
                'qualities': [f'{h}p' for h in heights] or ['best'],
                'url': url
            }
        })
    except Exception as e:
        return jsonify({'error': str(e).replace('ERROR: ', '', 1)}), 500


@app.route('/api/download', methods=['POST'])
def get_download_url():
    """Return a direct media URL; the browser downloads it (the server never streams the file).

    Serverless has no ffmpeg, so we pick a single pre-merged file (audio+video together).
    Some sites (notably YouTube) tie media URLs to the requesting IP, so those links may
    not work from the browser; use the CLI / self-hosted server for them.
    """
    data = request.get_json(silent=True)
    err = _bad_request(data)
    if err:
        return err
    url = normalize_url(data['url'])
    quality = data.get('quality')
    audio_only = bool(data.get('audioOnly', False))
    m = re.match(r'^(\d{3,4})p?$', str(quality or ''))
    cap = f"[height<={int(m.group(1))}]" if m else ""
    fmt = "bestaudio/best" if audio_only else f"b{cap}/b"
    try:
        info = _extract(url, fmt)
        direct = info.get('url')
        if not direct and info.get('requested_formats'):
            direct = info['requested_formats'][0].get('url')
        if not direct:
            return jsonify({'error': 'No direct download link available for this video'}), 404
        return jsonify({
            'success': True,
            'downloadUrl': direct,
            'title': info.get('title') or 'video',
            'quality': (f"{info['height']}p" if info.get('height') else (info.get('format_note') or 'best')),
            'message': 'Direct link from the source site. It may expire or be tied to this server\'s IP.'
        })
    except Exception as e:
        return jsonify({'error': str(e).replace('ERROR: ', '', 1)}), 500


@app.route('/api/formats', methods=['GET'])
def get_formats():
    """Get available formats."""
    return jsonify({
        'videoQualities': ["2160p", "1440p", "1080p", "720p", "480p", "360p"],
        'audioQualities': ["320kbps", "192kbps", "128kbps"]
    })


@app.route('/api/downloads', methods=['GET'])
def get_all_downloads():
    """Download list not available on serverless."""
    return jsonify({'downloads': []})


@app.route('/api/progress/<download_id>', methods=['GET'])
def get_progress(download_id):
    """Progress not available on serverless."""
    return jsonify({
        'id': download_id,
        'status': 'not_available',
        'message': 'Progress tracking not available on serverless'
    })


# ============== Error Handlers ==============

@app.errorhandler(404)
def not_found(e):
    return jsonify({'error': 'Not found'}), 404


@app.errorhandler(500)
def server_error(e):
    return jsonify({'error': 'Internal server error', 'details': str(e)}), 500


# Vercel expects 'app' to be the WSGI application
# No need for a separate handler function
