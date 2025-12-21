"""
YTSave Configuration
"""
import os

# Base directory
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Download settings
DOWNLOAD_DIR = os.path.join(BASE_DIR, "downloads")
TEMP_DIR = os.path.join(BASE_DIR, "temp")

# FFmpeg path (set to None to use system PATH)
FFMPEG_PATH = None

# Server settings
HOST = "127.0.0.1"
PORT = 3000
DEBUG = True

# Quality presets
VIDEO_QUALITIES = ["2160p", "1440p", "1080p", "720p", "480p", "360p", "144p"]
AUDIO_QUALITIES = ["320kbps", "192kbps", "128kbps"]

# Supported formats
VIDEO_FORMATS = ["mp4", "webm"]
AUDIO_FORMATS = ["mp3", "m4a"]

# Maximum concurrent downloads
MAX_CONCURRENT_DOWNLOADS = 3

# Create directories if they don't exist
os.makedirs(DOWNLOAD_DIR, exist_ok=True)
os.makedirs(TEMP_DIR, exist_ok=True)
