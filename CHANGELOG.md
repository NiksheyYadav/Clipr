# Changelog

All notable changes to Clipr will be documented in this file.

## [2.0.0] - 2025-12-22 - Clipr Rebrand

### 🎨 Major Rebrand
- **New Name**: YTSave → **Clipr**
- **New Tagline**: "Grab any video. Instantly."
- **New Logo**: Gradient play button design

### ✨ UI Redesign
- Premium glassmorphism dark theme
- Animated gradient backgrounds
- 3D hover effects on video cards
- Shimmer animation on progress bars
- Auto-paste URL from clipboard
- Smooth scroll-to-preview

### 🎯 UX Improvements
- Input validation with shake feedback
- Toast notifications with icons
- Improved mobile responsiveness
- Better empty state messaging

---

## [1.0.1] - 2025-12-22

### Fixed
- CLI argument parsing (URL as positional argument)
- Changed default port: 5000 → 8080 → 3000 (Windows socket issues)

### Added
- `CHANGELOG.md`
- `docs/` folder with documentation
- `docs/FUTURE_UPDATES.md` - AI features roadmap
- `docs/GETTING_STARTED.md` - Setup guide

---

## [1.0.0] - 2025-12-21

### Added
- 🎬 **Core Download Engine** - Download YouTube videos up to 4K quality
- 🎵 **Audio Extraction** - Extract audio as MP3 files
- 📋 **Playlist Support** - Download entire playlists
- 🌐 **Web Interface** - Modern dark-themed responsive UI
- 💻 **CLI Interface** - Full command-line support with progress bars
- 📊 **Progress Tracking** - Real-time download progress
- 🔄 **Queue Management** - Multiple concurrent downloads
- ⚙️ **Quality Selection** - Choose from available resolutions

### Technical
- Flask-based REST API server
- Pytubefix for YouTube extraction
- FFmpeg integration for video/audio merging
- Modular service architecture
