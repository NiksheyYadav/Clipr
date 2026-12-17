"""
Output formats, codecs and audio quality: which ones Clipr understands and how they map to yt-dlp.

Pure data + small pure functions (no yt-dlp import) so they load instantly and are easy to test.
"""
import argparse
import re

# yt-dlp's FFmpegExtractAudio can produce these. "ogg" is accepted as a friendly alias for vorbis.
AUDIO_FORMATS = ("mp3", "m4a", "aac", "opus", "vorbis", "flac", "wav")
AUDIO_ALIASES = {"ogg": "vorbis", "oga": "vorbis", "mp4a": "m4a"}
LOSSLESS_AUDIO = ("flac", "wav")

# Containers yt-dlp/ffmpeg can merge or convert video into.
VIDEO_CONTAINERS = ("mp4", "mkv", "webm", "mov", "avi", "flv")
VIDEO_ALIASES = {"matroska": "mkv", "m4v": "mp4", "quicktime": "mov"}

# Video codecs you can ask for. Value = yt-dlp's name for the codec.
CODECS = {"h264": "h264", "avc": "h264", "avc1": "h264",
          "h265": "h265", "hevc": "h265",
          "vp9": "vp9", "vp8": "vp8", "av1": "av1"}

# Native extension of the audio streams sites usually serve (used when ffmpeg is missing).
NATIVE_AUDIO_EXT = {"m4a": "m4a", "aac": "m4a", "opus": "webm", "vorbis": "webm"}


def classify(fmt):
    """('audio'|'video', normalized_name) for a format word, or raises ValueError."""
    f = (fmt or "").strip().lower().lstrip(".")
    f = AUDIO_ALIASES.get(f, VIDEO_ALIASES.get(f, f))
    if f in AUDIO_FORMATS:
        return "audio", f
    if f in VIDEO_CONTAINERS:
        return "video", f
    raise ValueError(f)


def parse_format(value):
    """argparse type for -f/--format."""
    try:
        return classify(value)[1]
    except ValueError:
        raise argparse.ArgumentTypeError(
            f"unknown format '{value}'. Video: {', '.join(VIDEO_CONTAINERS)}. "
            f"Audio: {', '.join(AUDIO_FORMATS)}.") from None


def parse_codec(value):
    """argparse type for -c/--codec."""
    key = (value or "").strip().lower()
    if key not in CODECS:
        raise argparse.ArgumentTypeError(
            f"unknown codec '{value}'. Choose: h264, h265 (hevc), vp9, vp8, av1.")
    return CODECS[key]


_VBR_RE = re.compile(r"^(10|\d)$")
_BITRATE_RE = re.compile(r"^(\d{2,3})\s*k?$", re.I)


def parse_audio_quality(value):
    """argparse type for --audio-quality: '0'..'10' (0 = best, VBR scale) or a bitrate in kbit/s like 192 / 192k."""
    text = str(value).strip()
    if _VBR_RE.match(text):
        return text
    m = _BITRATE_RE.match(text)
    if m and 16 <= int(m.group(1)) <= 512:
        # yt-dlp wants a bare number: <= 10 means the VBR scale, anything larger is kbit/s.
        return str(int(m.group(1)))
    raise argparse.ArgumentTypeError(
        f"invalid audio quality '{value}' (use 0-10 where 0 is best, or a bitrate like 128k, 192k, 320k)")


def video_sort(container=None, codec=None):
    """yt-dlp format_sort fields so that, without re-encoding, the chosen streams fit the container/codec.

    A codec you ask for is honoured before resolution (asking for h264 gives you the best h264, even if a
    higher-resolution VP9 exists).
    """
    sort = []
    if codec:
        sort.append(f"vcodec:{codec}")
    if container in ("mp4", "mov", "avi", "flv"):
        if not codec:
            sort.append("vcodec:h264")
        sort += ["vext:mp4", "aext:m4a", "acodec:aac"]
    elif container == "webm":
        sort += ["vext:webm", "aext:webm", "acodec:opus"]
    return sort


def audio_selector(audio_format, have_ffmpeg):
    """Format selector for audio downloads. Without ffmpeg we can only take what the site serves."""
    if have_ffmpeg:
        return "bestaudio/best"
    ext = NATIVE_AUDIO_EXT.get(audio_format)
    return f"bestaudio[ext={ext}]/bestaudio/best" if ext else "bestaudio/best"


def supported_table():
    """Text for `clipr formats` (no URL)."""
    return (
        "🎞️  Video containers  (-f):  " + ", ".join(VIDEO_CONTAINERS) + "\n"
        "🎵 Audio formats      (-f):  " + ", ".join(AUDIO_FORMATS) + "   (ogg = vorbis)\n"
        "🧩 Video codecs       (-c):  h264, h265 (hevc), vp9, vp8, av1\n"
        "🔊 Audio quality (--audio-quality):  0-10 (0 = best) or a bitrate such as 128k, 192k, 320k\n"
        "\n"
        "Examples:\n"
        "  clipr URL -f mkv                  save as MKV (streams are copied, no re-encoding: fast)\n"
        "  clipr URL -f mp4 -c h264          MP4 with H.264 video (plays everywhere)\n"
        "  clipr URL -c av1 -q 1080p         prefer AV1 up to 1080p\n"
        "  clipr URL -f flac                 audio only, lossless FLAC\n"
        "  clipr URL -f mp3 --audio-quality 320k\n"
        "  clipr URL -f webm --recode        force re-encode to WebM (slow, uses CPU)\n"
        "  clipr formats URL                 list every stream the site offers\n"
        "  clipr URL -s 137+140              advanced: any yt-dlp format selector\n"
    )
