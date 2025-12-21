"""
Clipr - Vercel Serverless Function Entry Point

This file serves as the entry point for Vercel's Python serverless functions.
"""
import os
import sys

# Add parent directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS

# Initialize Flask app
app = Flask(__name__, static_folder='../static')
CORS(app)

# Import configuration (with defaults for Vercel)
try:
    from config import VIDEO_QUALITIES, AUDIO_QUALITIES
except ImportError:
    VIDEO_QUALITIES = ["2160p", "1440p", "1080p", "720p", "480p", "360p", "144p"]
    AUDIO_QUALITIES = ["320kbps", "192kbps", "128kbps"]

# ============== Static Files ==============

@app.route('/')
def index():
    """Serve the main web UI."""
    return send_from_directory('../static', 'index.html')


@app.route('/static/<path:filename>')
def serve_static(filename):
    """Serve static files."""
    return send_from_directory('../static', filename)


@app.route('/static/css/<path:filename>')
def serve_css(filename):
    """Serve CSS files."""
    return send_from_directory('../static/css', filename)


@app.route('/static/js/<path:filename>')
def serve_js(filename):
    """Serve JS files."""
    return send_from_directory('../static/js', filename)


# ============== API Endpoints ==============

@app.route('/api/info', methods=['POST'])
def get_video_info():
    """
    Get video metadata from URL.
    """
    try:
        from pytubefix import YouTube
        from utils.validators import is_valid_youtube_url, format_duration
    except ImportError:
        # Fallback for missing imports
        return jsonify({'error': 'Server configuration error'}), 500

    data = request.get_json()
    url = data.get('url', '').strip()
    
    if not url:
        return jsonify({'error': 'URL is required'}), 400
    
    if not is_valid_youtube_url(url):
        return jsonify({'error': 'Invalid YouTube URL'}), 400
    
    try:
        yt = YouTube(url)
        
        # Get available qualities
        streams = yt.streams.filter(adaptive=True, file_extension="mp4", only_video=True)
        qualities = sorted(
            list(set(s.resolution for s in streams if s.resolution)),
            key=lambda x: int(x.replace('p', '')),
            reverse=True
        )
        
        return jsonify({
            'success': True,
            'video': {
                'id': yt.video_id,
                'title': yt.title,
                'author': yt.author,
                'duration': yt.length,
                'duration_formatted': format_duration(yt.length),
                'thumbnail': yt.thumbnail_url,
                'views': yt.views,
                'qualities': qualities,
                'url': url
            }
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/download', methods=['POST'])
def get_download_url():
    """
    Get direct download URL for a video.
    
    Note: On Vercel (serverless), we can't download files to disk.
    Instead, we return the direct stream URL for client-side download.
    """
    try:
        from pytubefix import YouTube
        from utils.validators import is_valid_youtube_url
    except ImportError:
        return jsonify({'error': 'Server configuration error'}), 500

    data = request.get_json()
    url = data.get('url', '').strip()
    quality = data.get('quality')
    audio_only = data.get('audioOnly', False)
    
    if not url:
        return jsonify({'error': 'URL is required'}), 400
    
    if not is_valid_youtube_url(url):
        return jsonify({'error': 'Invalid YouTube URL'}), 400
    
    try:
        yt = YouTube(url)
        
        if audio_only:
            # Get best audio stream
            stream = yt.streams.filter(only_audio=True).order_by("abr").desc().first()
        else:
            # Get video stream
            if quality:
                stream = yt.streams.filter(
                    adaptive=True, file_extension="mp4", only_video=True, resolution=quality
                ).first()
            
            if not quality or not stream:
                stream = yt.streams.filter(
                    adaptive=True, file_extension="mp4", only_video=True
                ).order_by("resolution").desc().first()
        
        if not stream:
            return jsonify({'error': 'No suitable stream found'}), 404
        
        return jsonify({
            'success': True,
            'downloadUrl': stream.url,
            'title': yt.title,
            'quality': stream.resolution if hasattr(stream, 'resolution') else stream.abr,
            'filesize': stream.filesize,
            'message': 'Click to download. Note: Audio and video are separate on serverless.'
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/formats', methods=['GET'])
def get_formats():
    """Get available video and audio formats."""
    return jsonify({
        'videoQualities': VIDEO_QUALITIES,
        'audioQualities': AUDIO_QUALITIES
    })


@app.route('/api/progress/<download_id>', methods=['GET'])
def get_progress(download_id):
    """
    Progress tracking is not available on serverless.
    """
    return jsonify({
        'id': download_id,
        'status': 'not_available',
        'message': 'Progress tracking not available on serverless deployment'
    })


@app.route('/api/downloads', methods=['GET'])
def get_all_downloads():
    """
    Download list is not available on serverless.
    """
    return jsonify({
        'downloads': [],
        'message': 'Download queue not available on serverless deployment'
    })


# ============== Error Handlers ==============

@app.errorhandler(404)
def not_found(e):
    return jsonify({'error': 'Not found'}), 404


@app.errorhandler(500)
def server_error(e):
    return jsonify({'error': 'Internal server error'}), 500


# Vercel handler
def handler(environ, start_response):
    return app(environ, start_response)


# For local development
if __name__ == '__main__':
    app.run(host='127.0.0.1', port=3000, debug=True)
