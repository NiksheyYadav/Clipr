"""
YTSave Flask Web Server

REST API for video downloads (YouTube + 1000+ sites via yt-dlp) with real-time progress updates.
"""
import os
from flask import Flask, request, jsonify, send_from_directory

from config import HOST, PORT, DEBUG, DOWNLOAD_DIR, VIDEO_QUALITIES, AUDIO_QUALITIES
from services.download_manager import get_download_manager, DownloadStatus
from utils.validators import is_valid_video_url, is_public_url
from clipr import formats as clipr_formats

# Initialize Flask app
app = Flask(__name__, static_folder='static')
# The UI is served by this same app, so CORS is not needed. Opt in explicitly for a separate front-end:
#   CLIPR_CORS_ORIGINS="https://my-frontend.example"
_cors = os.environ.get('CLIPR_CORS_ORIGINS')
if _cors:
    from flask_cors import CORS
    CORS(app, origins=[o.strip() for o in _cors.split(',') if o.strip()])


def resolve_host(env=None, default=HOST):
    """Where to listen. Local runs stay on 127.0.0.1 (not reachable from your wifi);
    containers (Railway sets PORT) or an explicit HOST bind to all interfaces."""
    env = os.environ if env is None else env
    return env.get('HOST') or ('0.0.0.0' if env.get('PORT') else default)

# Get download manager
manager = get_download_manager()


# ============== Static Files ==============

@app.route('/')
def index():
    """Serve the main web UI."""
    return send_from_directory('static', 'index.html')


@app.route('/static/<path:filename>')
def serve_static(filename):
    """Serve static files."""
    return send_from_directory('static', filename)


# ============== API Endpoints ==============

@app.route('/api/info', methods=['POST'])
def get_video_info():
    """
    Get video metadata from URL.
    
    Request body: {"url": "https://any-video-site.com/..."}
    """
    data = request.get_json()
    url = data.get('url', '').strip()
    
    if not url:
        return jsonify({'error': 'URL is required'}), 400
    
    if not is_valid_video_url(url):
        return jsonify({'error': 'Please enter a valid link (http/https)'}), 400

    if not is_public_url(url):
        return jsonify({'error': 'Links to private/local addresses are not allowed'}), 400
    
    try:
        info = manager.get_video_info(url)
        return jsonify({
            'success': True,
            'video': {
                'id': info.video_id,
                'title': info.title,
                'author': info.author,
                'duration': info.duration,
                'duration_formatted': info.duration_formatted,
                'thumbnail': info.thumbnail_url,
                'views': info.views,
                'qualities': info.available_qualities,
                'url': info.url
            }
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/download', methods=['POST'])
def start_download():
    """
    Start a new download.
    
    Request body: {
        "url": "https://any-video-site.com/...",
        "quality": "1080p" (optional),
        "audioOnly": false (optional),
        "format": "mkv|webm|mp3|flac|... (optional)",
        "codec": "h264|h265|vp9|av1 (optional)"
    }
    """
    data = request.get_json()
    url = data.get('url', '').strip()
    quality = data.get('quality')
    audio_only = data.get('audioOnly', False)
    fmt = data.get('format')    # e.g. mkv, webm, flac, mp3 (optional)
    codec = data.get('codec')   # e.g. h264, av1 (optional)
    
    if not url:
        return jsonify({'error': 'URL is required'}), 400
    
    if not is_valid_video_url(url):
        return jsonify({'error': 'Please enter a valid link (http/https)'}), 400

    if not is_public_url(url):
        return jsonify({'error': 'Links to private/local addresses are not allowed'}), 400
    
    try:
        if fmt:
            fmt = clipr_formats.parse_format(fmt)
        if codec:
            codec = clipr_formats.parse_codec(codec)
    except Exception as e:
        return jsonify({'error': str(e)}), 400

    try:
        download_id = manager.add_download(
            url=url,
            quality=quality,
            audio_only=audio_only,
            fmt=fmt,
            codec=codec
        )
        
        return jsonify({
            'success': True,
            'downloadId': download_id,
            'message': 'Download started'
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/progress/<download_id>', methods=['GET'])
def get_progress(download_id):
    """Get download progress by ID."""
    task = manager.get_download(download_id)
    
    if not task:
        return jsonify({'error': 'Download not found'}), 404
    
    return jsonify({
        'id': task.id,
        'title': task.title,
        'status': task.status.value,
        'progress': task.progress,
        'message': task.message,
        'outputPath': task.output_path,
        'error': task.error
    })


@app.route('/api/downloads', methods=['GET'])
def get_all_downloads():
    """Get all active and queued downloads."""
    downloads = manager.get_all_downloads()
    
    return jsonify({
        'downloads': [
            {
                'id': task.id,
                'title': task.title,
                'url': task.url,
                'quality': task.quality,
                'audioOnly': task.audio_only,
                'status': task.status.value,
                'progress': task.progress,
                'message': task.message
            }
            for task in downloads
            if task.status not in [DownloadStatus.COMPLETED, DownloadStatus.ERROR, DownloadStatus.CANCELLED]
        ]
    })


@app.route('/api/history', methods=['GET'])
def get_history():
    """Get download history."""
    limit = request.args.get('limit', 50, type=int)
    history = manager.get_history(limit=limit)
    
    return jsonify({
        'history': [
            {
                'id': task.id,
                'title': task.title,
                'status': task.status.value,
                'outputPath': task.output_path,
                'completedAt': task.completed_at.isoformat() if task.completed_at else None,
                'error': task.error
            }
            for task in history
        ]
    })


@app.route('/api/cancel/<download_id>', methods=['POST'])
def cancel_download(download_id):
    """Cancel an active download."""
    success = manager.cancel_download(download_id)
    
    if success:
        return jsonify({'success': True, 'message': 'Download cancelled'})
    else:
        return jsonify({'error': 'Could not cancel download'}), 400


@app.route('/api/formats', methods=['GET'])
def get_formats():
    """Get available video and audio formats."""
    return jsonify({
        'videoQualities': VIDEO_QUALITIES,
        'audioQualities': AUDIO_QUALITIES
    })


@app.route('/api/open-folder', methods=['POST'])
def open_download_folder():
    """Open the downloads folder in file explorer."""
    try:
        if os.name == 'nt':  # Windows
            os.startfile(DOWNLOAD_DIR)
        elif os.name == 'posix':  # macOS/Linux
            import subprocess
            subprocess.run(['open' if os.uname().sysname == 'Darwin' else 'xdg-open', DOWNLOAD_DIR])
        
        return jsonify({'success': True})
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ============== Error Handlers ==============

@app.errorhandler(404)
def not_found(e):
    return jsonify({'error': 'Not found'}), 404


@app.errorhandler(500)
def server_error(e):
    return jsonify({'error': 'Internal server error'}), 500


# ============== Main Entry ==============

if __name__ == '__main__':
    # Railway sets PORT env variable
    port = int(os.environ.get('PORT', PORT))
    host = resolve_host()
    
    print(f"""
╔═══════════════════════════════════════════════════╗
║                                                   ║
║           ▄████▄   ██▓     ██▓ ██▓███   ██▀███    ║
║          ▒██▀ ▀█  ▓██▒    ▓██▒▓██░  ██▒▓██ ▒ ██▒  ║
║          ▒▓█    ▄ ▒██░    ▒██▒▓██░ ██▓▒▓██ ░▄█ ▒  ║
║          ▒▓▓▄ ▄██▒▒██░    ░██░▒██▄█▓▒ ▒▒██▀▀█▄    ║
║          ▒ ▓███▀ ░░██████▒░██░▒██▒ ░  ░░██▓ ▒██▒  ║
║          ░ ░▒ ▒  ░░ ▒░▓  ░░▓  ▒▓▒░ ░  ░░ ▒▓ ░▒▓░  ║
║                                                   ║
║          Grab any video. Instantly.               ║
╠═══════════════════════════════════════════════════╣
║  🌐 Server: http://{host}:{port}
║  📁 Downloads: {DOWNLOAD_DIR[:30]}...
╚═══════════════════════════════════════════════════╝
    """)
    app.run(host=host, port=port, debug=False)
