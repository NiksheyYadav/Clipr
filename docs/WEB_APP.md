<div align="center">

# 🎬 Clipr

### Grab any video. Instantly.

[![PyPI version](https://img.shields.io/pypi/v/clipr-yt?color=ff3366&style=for-the-badge)](https://pypi.org/project/clipr-yt/)
[![Downloads](https://img.shields.io/pypi/dm/clipr-yt?color=ff6b3d&style=for-the-badge)](https://pypi.org/project/clipr-yt/)
[![License](https://img.shields.io/github/license/NiksheyYadav/Clipr?color=00d47e&style=for-the-badge)](LICENSE)
[![Python](https://img.shields.io/badge/python-3.8+-blue?style=for-the-badge&logo=python&logoColor=white)](https://python.org)

<p align="center">
  <strong>A powerful YouTube video downloader with CLI and beautiful web interface.</strong>
  <br>
  Download videos in up to 4K, extract audio as MP3, grab entire playlists.
</p>

[Installation](#-installation) •
[Usage](#-usage) •
[Features](#-features) •
[Screenshots](#-screenshots) •
[API](#-api-reference) •
[Contributing](#-contributing)

</div>

---

## ⚡ Quick Start

```bash
pip install clipr-yt
```

```bash
# Download a video
clipr https://youtube.com/watch?v=dQw4w9WgXcQ

# Download audio only (MP3)
clipr https://youtube.com/watch?v=dQw4w9WgXcQ -a

# Download in specific quality
clipr https://youtube.com/watch?v=dQw4w9WgXcQ -q 1080p

# Download entire playlist
clipr https://youtube.com/playlist?list=PLxxxxxx
```

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 🎬 **4K Video Downloads** | Download videos up to 2160p quality |
| 🎵 **Audio Extraction** | Extract audio as high-quality MP3 |
| 📋 **Playlist Support** | Download entire playlists in one command |
| 🌐 **Web Interface** | Beautiful, responsive dark-themed UI |
| 💻 **CLI Interface** | Full-featured command-line tool |
| 📊 **Progress Tracking** | Real-time download progress with ETA |
| 🔀 **Auto-Merge** | Automatically merges video + audio streams |
| 🚀 **Fast Downloads** | Optimized for speed |

---

## 📦 Installation

### Via pip (Recommended)

```bash
pip install clipr-yt
```

### From Source

```bash
git clone https://github.com/NiksheyYadav/Clipr.git
cd Clipr
pip install -r requirements.txt
```

### Requirements

- **Python 3.8+**
- **FFmpeg** (for merging video + audio)

```bash
# Install FFmpeg
# Windows
winget install FFmpeg

# macOS
brew install ffmpeg

# Linux (Ubuntu/Debian)
sudo apt install ffmpeg
```

---

## 🚀 Usage

### Command Line Interface

```bash
# Basic download (best quality)
clipr https://youtube.com/watch?v=VIDEO_ID

# Specify quality
clipr https://youtube.com/watch?v=VIDEO_ID -q 720p

# Audio only (MP3)
clipr https://youtube.com/watch?v=VIDEO_ID -a

# Custom output directory
clipr https://youtube.com/watch?v=VIDEO_ID -o ~/Downloads/Videos

# Download playlist
clipr https://youtube.com/playlist?list=PLAYLIST_ID
```

### CLI Options

| Option | Description |
|--------|-------------|
| `-q, --quality` | Video quality (2160p, 1440p, 1080p, 720p, 480p, 360p) |
| `-a, --audio-only` | Download audio only as MP3 |
| `-o, --output` | Output directory |
| `-p, --playlist` | Force playlist mode |
| `--server` | Start web interface |
| `--port` | Server port (default: 3000) |
| `--help` | Show help message |

### Web Interface

```bash
clipr --server
# Open http://localhost:3000
```

Or run directly:

```bash
python app.py
```

---

## 📸 Screenshots

<div align="center">
  <p><strong>🌙 Beautiful dark-themed web interface with glassmorphism design</strong></p>
  <p><em>Run <code>clipr --server</code> and open http://localhost:3000 to see!</em></p>
</div>

### Features:
- 🎨 Premium glassmorphism UI
- 🌓 Dark theme
- 📱 Fully responsive
- ⚡ Real-time progress tracking
- 🎬 Video preview with quality selection

---

## 🔌 API Reference

Clipr also provides a REST API when running the web server:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/info` | POST | Get video metadata |
| `/api/download` | POST | Start download |
| `/api/progress/:id` | GET | Get download progress |
| `/api/downloads` | GET | List active downloads |
| `/api/formats` | GET | Get available formats |

### Example API Usage

```python
import requests

# Get video info
response = requests.post('http://localhost:3000/api/info', json={
    'url': 'https://youtube.com/watch?v=VIDEO_ID'
})
print(response.json())
```

---

## 🛠️ Tech Stack

- **Python** - Core language
- **Flask** - Web framework
- **pytubefix** - YouTube extraction
- **FFmpeg** - Video/audio processing
- **tqdm** - Progress bars

---

## 📝 Changelog

### v2.0.0 (2024-12-21)
- 🎨 Complete UI redesign with glassmorphism
- 🔧 Rebranded from YTSave to Clipr
- 📱 Mobile-responsive design
- 📦 Published to PyPI
- 📖 Added in-app documentation

### v1.0.0
- Initial release
- CLI and web interface
- Video/audio downloads
- Playlist support

---

## 🤝 Contributing

Contributions are welcome! Feel free to:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing`)
5. Open a Pull Request

---

## 📄 License

MIT © [Nikshey Yadav](https://github.com/NiksheyYadav)

---

<div align="center">

**If you find Clipr useful, please ⭐ star the repo!**

Made with ❤️ by [Nikshey Yadav](https://github.com/NiksheyYadav)

</div>
