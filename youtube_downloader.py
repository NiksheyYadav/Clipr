"""
YouTube Downloader Core Module

Provides a class-based interface for downloading YouTube videos and audio
with support for progress callbacks and quality selection.
"""
import os
import subprocess
import uuid
from dataclasses import dataclass
from typing import Callable, Optional

from pytubefix import YouTube
from pytubefix.cli import on_progress

from config import DOWNLOAD_DIR, TEMP_DIR, FFMPEG_PATH
from utils.validators import sanitize_filename, format_duration, format_file_size

# Import PO Token config
try:
    from po_token import VISITOR_DATA, PO_TOKEN, USE_PO_TOKEN
except ImportError:
    USE_PO_TOKEN = False
    VISITOR_DATA = None
    PO_TOKEN = None


def create_youtube(url: str) -> YouTube:
    """Create YouTube object with optional PO token."""
    if USE_PO_TOKEN and VISITOR_DATA and PO_TOKEN:
        return YouTube(url, use_po_token=True, po_token_verifier=(VISITOR_DATA, PO_TOKEN))
    return YouTube(url)


@dataclass
class VideoInfo:
    """Video metadata container."""
    video_id: str
    title: str
    author: str
    duration: int
    duration_formatted: str
    thumbnail_url: str
    views: int
    available_qualities: list
    url: str


@dataclass
class DownloadProgress:
    """Download progress container."""
    download_id: str
    status: str  # 'pending', 'downloading', 'merging', 'completed', 'error'
    progress: float  # 0-100
    current_file: str
    speed: str
    eta: str
    message: str


class YouTubeDownloader:
    """
    A class for downloading YouTube videos with progress tracking
    and quality selection.
    """

    def __init__(self, output_dir: str = None, progress_callback: Callable = None):
        """
        Initialize the downloader.
        
        Args:
            output_dir: Directory to save downloads (default: config.DOWNLOAD_DIR)
            progress_callback: Callback function for progress updates
        """
        self.output_dir = output_dir or DOWNLOAD_DIR
        self.progress_callback = progress_callback
        self.ffmpeg_path = FFMPEG_PATH or "ffmpeg"
        
        os.makedirs(self.output_dir, exist_ok=True)
        os.makedirs(TEMP_DIR, exist_ok=True)

    def get_video_info(self, url: str) -> VideoInfo:
        """
        Get video metadata from URL.
        
        Args:
            url: YouTube video URL
            
        Returns:
            VideoInfo object with video metadata
        """
        yt = create_youtube(url)
        
        # Get available qualities
        streams = yt.streams.filter(adaptive=True, file_extension="mp4", only_video=True)
        qualities = sorted(
            list(set(s.resolution for s in streams if s.resolution)),
            key=lambda x: int(x.replace('p', '')),
            reverse=True
        )
        
        return VideoInfo(
            video_id=yt.video_id,
            title=yt.title,
            author=yt.author,
            duration=yt.length,
            duration_formatted=format_duration(yt.length),
            thumbnail_url=yt.thumbnail_url,
            views=yt.views,
            available_qualities=qualities,
            url=url
        )

    def download_video(
        self,
        url: str,
        quality: str = None,
        audio_only: bool = False,
        download_id: str = None
    ) -> str:
        """
        Download a YouTube video.
        
        Args:
            url: YouTube video URL
            quality: Desired quality (e.g., '1080p'). None for highest.
            audio_only: If True, download audio only
            download_id: Unique identifier for this download
            
        Returns:
            Path to the downloaded file
        """
        download_id = download_id or str(uuid.uuid4())[:8]
        
        try:
            # Create progress callback wrapper
            def pytube_progress(stream, chunk, remaining):
                if self.progress_callback:
                    total = stream.filesize
                    downloaded = total - remaining
                    progress = (downloaded / total) * 100
                    self.progress_callback(DownloadProgress(
                        download_id=download_id,
                        status='downloading',
                        progress=progress,
                        current_file=stream.title,
                        speed='',
                        eta='',
                        message=f"Downloading: {progress:.1f}%"
                    ))

            yt = create_youtube(url)
            yt.register_on_progress_callback(pytube_progress)
            
            self._update_progress(download_id, 'pending', 0, f"Fetching: {yt.title}")

            if audio_only:
                return self._download_audio(yt, download_id)
            else:
                return self._download_video_with_audio(yt, quality, download_id)

        except Exception as e:
            self._update_progress(download_id, 'error', 0, f"Error: {str(e)}")
            raise

    def _download_video_with_audio(
        self,
        yt: YouTube,
        quality: str,
        download_id: str
    ) -> str:
        """Download video and audio streams, then merge them."""
        
        # Get video stream
        video_streams = yt.streams.filter(
            adaptive=True, file_extension="mp4", only_video=True
        )
        
        if quality:
            video_stream = video_streams.filter(resolution=quality).first()
        if not quality or not video_stream:
            video_stream = video_streams.order_by("resolution").desc().first()

        # Get audio stream
        audio_stream = yt.streams.filter(
            adaptive=True, file_extension="mp4", only_audio=True
        ).order_by("abr").desc().first()

        if not video_stream or not audio_stream:
            raise ValueError("Could not find suitable video/audio streams")

        # Temporary file paths
        temp_video = os.path.join(TEMP_DIR, f"{download_id}_video.mp4")
        temp_audio = os.path.join(TEMP_DIR, f"{download_id}_audio.mp4")
        
        # Create safe filename
        safe_title = sanitize_filename(yt.title)
        final_file = os.path.join(self.output_dir, f"{safe_title}.mp4")

        # Download video
        self._update_progress(
            download_id, 'downloading', 10,
            f"Downloading video ({video_stream.resolution})..."
        )
        video_stream.download(output_path=TEMP_DIR, filename=f"{download_id}_video.mp4")

        # Download audio
        self._update_progress(
            download_id, 'downloading', 60,
            f"Downloading audio ({audio_stream.abr})..."
        )
        audio_stream.download(output_path=TEMP_DIR, filename=f"{download_id}_audio.mp4")

        # Merge with FFmpeg
        self._update_progress(download_id, 'merging', 85, "Merging video and audio...")
        self._merge_streams(temp_video, temp_audio, final_file)

        # Cleanup temp files
        self._cleanup_temp_files(temp_video, temp_audio)

        self._update_progress(download_id, 'completed', 100, f"Download complete!")
        
        return final_file

    def _download_audio(self, yt: YouTube, download_id: str) -> str:
        """Download audio only."""
        
        audio_stream = yt.streams.filter(
            adaptive=True, only_audio=True
        ).order_by("abr").desc().first()

        if not audio_stream:
            raise ValueError("Could not find audio stream")

        safe_title = sanitize_filename(yt.title)
        
        self._update_progress(
            download_id, 'downloading', 20,
            f"Downloading audio ({audio_stream.abr})..."
        )

        # Download to temp
        temp_audio = os.path.join(TEMP_DIR, f"{download_id}_audio.mp4")
        audio_stream.download(output_path=TEMP_DIR, filename=f"{download_id}_audio.mp4")

        # Convert to MP3
        self._update_progress(download_id, 'merging', 80, "Converting to MP3...")
        final_file = os.path.join(self.output_dir, f"{safe_title}.mp3")
        
        self._convert_to_mp3(temp_audio, final_file)
        
        # Cleanup
        if os.path.exists(temp_audio):
            os.remove(temp_audio)

        self._update_progress(download_id, 'completed', 100, "Download complete!")
        
        return final_file

    def _merge_streams(self, video_path: str, audio_path: str, output_path: str):
        """Merge video and audio streams using FFmpeg."""
        cmd = [
            self.ffmpeg_path, "-y",
            "-i", video_path,
            "-i", audio_path,
            "-c", "copy",
            output_path
        ]
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT, check=True)

    def _convert_to_mp3(self, input_path: str, output_path: str, bitrate: str = "192k"):
        """Convert audio file to MP3 using FFmpeg."""
        cmd = [
            self.ffmpeg_path, "-y",
            "-i", input_path,
            "-vn",
            "-acodec", "libmp3lame",
            "-ab", bitrate,
            output_path
        ]
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT, check=True)

    def _cleanup_temp_files(self, *files):
        """Remove temporary files."""
        for f in files:
            if os.path.exists(f):
                os.remove(f)

    def _update_progress(self, download_id: str, status: str, progress: float, message: str):
        """Send progress update via callback."""
        if self.progress_callback:
            self.progress_callback(DownloadProgress(
                download_id=download_id,
                status=status,
                progress=progress,
                current_file='',
                speed='',
                eta='',
                message=message
            ))


# Legacy function for backward compatibility
def download_youtube_4k(url: str, output_path: str = "."):
    """
    Downloads a YouTube video at the highest available quality (up to 4K).
    Legacy function maintained for backward compatibility.
    """
    def print_progress(p: DownloadProgress):
        print(f"  {p.message}")

    downloader = YouTubeDownloader(output_dir=output_path, progress_callback=print_progress)
    
    try:
        info = downloader.get_video_info(url)
        print(f"\nTitle: {info.title}")
        print(f"Author: {info.author}")
        print(f"Length: {info.duration} seconds")
        
        result = downloader.download_video(url)
        print(f"✓ Download completed! Saved to: {result}")
        
    except Exception as e:
        print(f"✗ Error: {e}")


if __name__ == "__main__":
    import sys
    
    if len(sys.argv) < 2:
        print("Usage: python youtube_downloader.py <YouTube_URL> [output_path]")
        sys.exit(1)

    video_url = sys.argv[1]
    save_path = sys.argv[2] if len(sys.argv) > 2 else None
    
    downloader = YouTubeDownloader(output_dir=save_path) if save_path else YouTubeDownloader()
    
    try:
        info = downloader.get_video_info(video_url)
        print(f"\nTitle: {info.title}")
        print(f"Author: {info.author}")
        print(f"Duration: {info.duration_formatted}")
        print(f"Available qualities: {', '.join(info.available_qualities)}")
        
        result = downloader.download_video(video_url)
        print(f"\n✓ Download completed! Saved to: {result}")
        
    except Exception as e:
        print(f"\n✗ Error: {e}")
        sys.exit(1)
