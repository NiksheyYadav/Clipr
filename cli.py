"""
YTSave CLI - Command Line Interface

Provides a rich command-line interface for downloading YouTube videos.
"""
import argparse
import sys
import os

from tqdm import tqdm

from youtube_downloader import YouTubeDownloader, DownloadProgress
from services.playlist_downloader import PlaylistDownloader
from utils.validators import is_valid_youtube_url, is_playlist_url
from config import DOWNLOAD_DIR, VIDEO_QUALITIES


def create_progress_bar():
    """Create a tqdm progress bar wrapper."""
    pbar = None
    
    def update_progress(progress: DownloadProgress):
        nonlocal pbar
        
        if progress.status == 'pending':
            print(f"\n🎬 {progress.message}")
        elif progress.status == 'downloading':
            if pbar is None:
                pbar = tqdm(total=100, desc="Downloading", unit="%", 
                           bar_format='{l_bar}{bar}| {n:.1f}/{total:.0f}%')
            pbar.n = progress.progress
            pbar.refresh()
        elif progress.status == 'merging':
            if pbar:
                pbar.close()
                pbar = None
            print("\n🔧 Merging video and audio...")
        elif progress.status == 'completed':
            if pbar:
                pbar.close()
            print(f"\n✅ {progress.message}")
        elif progress.status == 'error':
            if pbar:
                pbar.close()
            print(f"\n❌ {progress.message}")
    
    return update_progress


def download_single(url, output, quality, audio_only):
    """Download a single video."""
    downloader = YouTubeDownloader(
        output_dir=output,
        progress_callback=create_progress_bar()
    )
    
    try:
        # Get video info first
        print("\n📡 Fetching video information...")
        info = downloader.get_video_info(url)
        
        print(f"\n{'─' * 50}")
        print(f"📺 Title:    {info.title}")
        print(f"👤 Author:   {info.author}")
        print(f"⏱️  Duration: {info.duration_formatted}")
        print(f"🎞️  Qualities: {', '.join(info.available_qualities[:5])}")
        print(f"{'─' * 50}")
        
        # Download
        result = downloader.download_video(
            url=url,
            quality=quality,
            audio_only=audio_only
        )
        
        print(f"\n📁 Saved to: {result}")
        
    except Exception as e:
        print(f"\n❌ Error: {e}")
        sys.exit(1)


def download_playlist(url, output, quality, audio_only):
    """Download a playlist."""
    playlist = PlaylistDownloader(output_dir=output)
    
    try:
        print("\n📡 Fetching playlist information...")
        info = playlist.get_playlist_info(url)
        
        print(f"\n{'─' * 50}")
        print(f"📋 Playlist: {info.title}")
        print(f"👤 Owner:    {info.owner}")
        print(f"🎬 Videos:   {info.video_count}")
        print(f"{'─' * 50}")
        
        def on_video_complete(current, total, path):
            print(f"✅ [{current}/{total}] Downloaded: {os.path.basename(path)}")
        
        def on_video_error(current, total, error):
            print(f"❌ [{current}/{total}] Error: {error}")
        
        results = playlist.download_playlist(
            url=url,
            quality=quality,
            audio_only=audio_only,
            on_video_complete=on_video_complete,
            on_video_error=on_video_error
        )
        
        print(f"\n{'─' * 50}")
        print(f"✅ Completed: {results['completed']}")
        print(f"❌ Failed:    {results['failed']}")
        print(f"📁 Saved to:  {output or DOWNLOAD_DIR}")
        print(f"{'─' * 50}")
        
    except Exception as e:
        print(f"\n❌ Error: {e}")
        sys.exit(1)


def run_server(host=None, port=None, debug=False):
    """Start the web server."""
    from app import app
    from config import HOST, PORT as DEFAULT_PORT
    
    host = host or HOST
    port = port or DEFAULT_PORT
    
    print(f"""
╔═══════════════════════════════════════════════════╗
║                     CLIPR                         ║
║          Grab any video. Instantly.               ║
╠═══════════════════════════════════════════════════╣
║  🌐 Server: http://{host}:{port}
║  📁 Downloads: {DOWNLOAD_DIR[:30]}...
╚═══════════════════════════════════════════════════╝
    """)
    
    app.run(host=host, port=port, debug=debug)


def main():
    parser = argparse.ArgumentParser(
        prog='clipr',
        description='🎬 Clipr - Grab any video. Instantly.',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python cli.py https://youtube.com/watch?v=xyz          Download video at best quality
  python cli.py https://youtube.com/watch?v=xyz -q 720p  Download at 720p
  python cli.py https://youtube.com/watch?v=xyz -a       Download audio only (MP3)
  python cli.py https://youtube.com/playlist?list=xyz    Download entire playlist
  python cli.py --server                                 Start web interface
        """
    )
    
    # URL argument (positional, optional)
    parser.add_argument('url', nargs='?', default=None,
                       help='YouTube URL to download')
    
    # Download options
    parser.add_argument('-o', '--output', default=None,
                       help=f'Output directory (default: {DOWNLOAD_DIR})')
    parser.add_argument('-q', '--quality', default=None,
                       choices=['2160p', '1440p', '1080p', '720p', '480p', '360p'],
                       help='Video quality (default: best available)')
    parser.add_argument('-a', '--audio-only', action='store_true',
                       help='Download audio only (MP3)')
    parser.add_argument('-p', '--playlist', action='store_true',
                       help='Force download as playlist')
    
    # Server options
    parser.add_argument('--server', action='store_true',
                       help='Start web server instead of downloading')
    parser.add_argument('--host', default=None,
                       help='Server host (default: 127.0.0.1)')
    parser.add_argument('--port', type=int, default=None,
                       help='Server port (default: 8080)')
    parser.add_argument('--debug', action='store_true',
                       help='Enable debug mode for server')
    
    args = parser.parse_args()
    
    # Handle server mode
    if args.server:
        run_server(host=args.host, port=args.port, debug=args.debug)
        return
    
    # Require URL for download
    if not args.url:
        parser.print_help()
        print("\n❌ Error: Please provide a YouTube URL or use --server")
        sys.exit(1)
    
    # Validate URL
    if not is_valid_youtube_url(args.url):
        print("❌ Invalid YouTube URL")
        print("   Supported formats:")
        print("   - https://youtube.com/watch?v=VIDEO_ID")
        print("   - https://youtube.com/shorts/VIDEO_ID")
        print("   - https://youtu.be/VIDEO_ID")
        print("   - https://youtube.com/playlist?list=PLAYLIST_ID")
        sys.exit(1)
    
    # Set default output directory
    output = args.output or DOWNLOAD_DIR
    
    # Auto-detect playlist
    if is_playlist_url(args.url) or args.playlist:
        download_playlist(args.url, output, args.quality, args.audio_only)
    else:
        download_single(args.url, output, args.quality, args.audio_only)


if __name__ == '__main__':
    main()
