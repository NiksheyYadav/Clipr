# Getting Started

## Prerequisites

### 1. Python 3.8+
Download from [python.org](https://python.org)

### 2. FFmpeg
FFmpeg is required for merging video and audio streams.

**Windows:**
```bash
winget install FFmpeg
```

**macOS:**
```bash
brew install ffmpeg
```

**Linux:**
```bash
sudo apt install ffmpeg
```

## Installation

```bash
# Clone or download the project
cd ytsave

# Install dependencies
pip install -r requirements.txt
```

## Usage

### Web Interface
```bash
python app.py
```
Open `http://localhost:5000` in your browser.

### Command Line
```bash
# Download video
python cli.py https://youtube.com/watch?v=VIDEO_ID

# Specific quality
python cli.py https://youtube.com/watch?v=VIDEO_ID -q 1080p

# Audio only
python cli.py https://youtube.com/watch?v=VIDEO_ID -a

# Playlist
python cli.py https://youtube.com/playlist?list=PLAYLIST_ID
```

## Troubleshooting

### Port 5000 in use
Change the port in `config.py`:
```python
PORT = 8080
```

### FFmpeg not found
Ensure FFmpeg is in your system PATH.
