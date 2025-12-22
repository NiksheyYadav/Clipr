# How I Built a YouTube Video Downloader in Python (And Published It to PyPI)

*A step-by-step journey of building Clipr — a CLI + web tool to download YouTube videos in stunning quality.*

---

## The Problem

We've all been there. You want to save a YouTube video for offline viewing, maybe for a flight or a road trip. You search for "YouTube downloader" and get bombarded with ad-infested websites that may or may not work.

I thought: *"I'm a developer. Why am I using these sketchy sites?"*

So I built my own. And then I published it to PyPI so anyone can install it with one command.

---

## Introducing Clipr 🎬

**Clipr** is a YouTube video downloader with:
- A beautiful web interface (dark theme, glassmorphism)
- A powerful CLI for automation
- Support for 4K videos
- Audio extraction (MP3)
- Playlist downloads

And the best part? It's completely open-source.

```bash
pip install clipr-yt
clipr https://youtube.com/watch?v=VIDEO_ID
```

That's it. One command to download any YouTube video.

---

## The Tech Stack

Here's what I used:

| Component | Technology |
|-----------|------------|
| Language | Python 3.8+ |
| YouTube Extraction | pytubefix |
| Web Framework | Flask |
| Video Processing | FFmpeg |
| Progress Bars | tqdm |
| Styling | Vanilla CSS (glassmorphism) |

### Why pytubefix?

The original `pytube` library had some issues with YouTube's frequent changes. `pytubefix` is a maintained fork that stays up-to-date with YouTube's API changes.

### Why Flask?

For a simple web interface, Flask is perfect. It's lightweight, easy to set up, and doesn't require a complex build process. No React, no npm, just Python.

---

## Building the CLI

The CLI was the first thing I built. Here's the core idea:

```python
from pytubefix import YouTube

def download_video(url, quality=None, audio_only=False):
    yt = YouTube(url)
    
    if audio_only:
        stream = yt.streams.filter(only_audio=True).first()
    else:
        stream = yt.streams.filter(resolution=quality).first()
    
    stream.download()
    print(f"Downloaded: {yt.title}")
```

But here's the tricky part: **high-quality videos (1080p+) are "adaptive streams"**, meaning video and audio are separate files. YouTube does this for bandwidth optimization.

So I had to:
1. Download the video stream
2. Download the audio stream
3. Merge them using FFmpeg

```python
import subprocess

def merge_video_audio(video_path, audio_path, output_path):
    command = [
        'ffmpeg', '-i', video_path, '-i', audio_path,
        '-c:v', 'copy', '-c:a', 'aac', output_path
    ]
    subprocess.run(command, capture_output=True)
```

---

## Building the Web Interface

I wanted something that looked premium. Not the typical developer "I made this in 5 minutes" look.

### Design Philosophy:
- **Dark theme** — Easy on the eyes
- **Glassmorphism** — Modern, trendy
- **Micro-animations** — Makes it feel alive
- **Responsive** — Works on mobile

Here's a snippet of the CSS:

```css
.preview-card {
    background: rgba(30, 30, 40, 0.6);
    backdrop-filter: blur(20px);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 20px;
}

.btn-download:hover {
    transform: translateY(-2px);
    box-shadow: 0 20px 40px rgba(255, 51, 102, 0.3);
}
```

The key to making a UI feel "premium" is **subtle details**:
- Shadows that feel real
- Transitions that are smooth (0.3s is the sweet spot)
- Colors that complement each other

---

## Publishing to PyPI

This was my first time publishing a package. Here's how easy it is:

### 1. Create `pyproject.toml`

```toml
[project]
name = "clipr-yt"
version = "2.0.0"
description = "Grab any video. Instantly."

[project.scripts]
clipr = "clipr.cli:main"
```

### 2. Build the package

```bash
pip install build
python -m build
```

### 3. Upload to PyPI

```bash
pip install twine
twine upload dist/*
```

That's it! Now anyone can run:

```bash
pip install clipr-yt
```

---

## Challenges I Faced

### 1. YouTube Bot Detection

YouTube has aggressive bot detection. They block requests from cloud servers (AWS, Vercel, etc.). I spent hours trying to deploy this on Vercel, Railway, and a VPS — all got blocked.

**Solution:** The CLI works perfectly on local machines. For a hosted solution, you'd need residential proxies.

### 2. FFmpeg Requirement

Merging video + audio requires FFmpeg. Not everyone has it installed.

**Solution:** Clear documentation and an error message that tells users exactly how to install it.

### 3. Package Structure

Getting the entry point right for PyPI was tricky. The `[project.scripts]` section needs to point to a function that exists when the package is installed.

---

## What I Learned

1. **Ship fast, iterate faster** — My first version was ugly. I improved it over time.
2. **PyPI is easier than you think** — Just `pyproject.toml` and two commands.
3. **Dark mode + gradients = instant premium** — Seriously, it works.
4. **YouTube's bot detection is no joke** — Don't bother with serverless for this.
5. **Open source is rewarding** — Seeing people use your tool is amazing.

---

## Try It Yourself

```bash
pip install clipr-yt
clipr https://youtube.com/watch?v=VIDEO_ID
```

**GitHub:** [github.com/NiksheyYadav/Clipr](https://github.com/NiksheyYadav/Clipr)

**PyPI:** [pypi.org/project/clipr-yt](https://pypi.org/project/clipr-yt)

---

## What's Next?

- [ ] Browser extension version
- [ ] Support for more platforms (Vimeo, Twitter, etc.)
- [ ] Desktop app (Electron or Tauri)

If you found this useful, give the repo a ⭐ on GitHub!

---

*Built with ❤️ by Nikshey Yadav*

---

**Tags:** #Python #WebDevelopment #OpenSource #YouTube #CLI #Flask #Tutorial #BuildInPublic
