"""Offline tests for output formats, codecs and audio quality."""
import argparse

import pytest

from clipr import cli, formats


@pytest.mark.parametrize("word,expected", [
    ("mkv", ("video", "mkv")), (".MP4", ("video", "mp4")), ("m4v", ("video", "mp4")),
    ("mp3", ("audio", "mp3")), ("ogg", ("audio", "vorbis")), ("FLAC", ("audio", "flac")),
])
def test_classify(word, expected):
    assert formats.classify(word) == expected


@pytest.mark.parametrize("bad", ["exe", "", "alac", "gif"])
def test_unknown_formats_are_rejected(bad):
    with pytest.raises(argparse.ArgumentTypeError):
        formats.parse_format(bad)


def test_codecs():
    assert formats.parse_codec("HEVC") == "h265"
    assert formats.parse_codec("avc") == "h264"
    with pytest.raises(argparse.ArgumentTypeError):
        formats.parse_codec("divx")


@pytest.mark.parametrize("raw,expected", [("0", "0"), ("10", "10"), ("192", "192"), ("320k", "320"), ("128 K", "128")])
def test_audio_quality_valid(raw, expected):
    # yt-dlp needs a bare number: <=10 is the VBR scale, bigger is kbit/s (it ignores '320K').
    assert formats.parse_audio_quality(raw) == expected


@pytest.mark.parametrize("raw", ["loud", "11", "15", "9999", "-1"])
def test_audio_quality_invalid(raw):
    with pytest.raises(argparse.ArgumentTypeError):
        formats.parse_audio_quality(raw)


def pps(opts):
    return opts.get("postprocessors", [])


def test_container_uses_remux_by_default_and_convert_with_recode():
    o = cli.build_options("/x", fmt="mkv", have_ffmpeg=True)
    assert o["merge_output_format"] == "mkv"
    assert pps(o) == [{"key": "FFmpegVideoRemuxer", "preferedformat": "mkv"}]
    o = cli.build_options("/x", fmt="webm", recode=True, have_ffmpeg=True)
    assert pps(o) == [{"key": "FFmpegVideoConvertor", "preferedformat": "webm"}]


def test_codec_is_sorted_before_resolution():
    o = cli.build_options("/x", codec="av1", have_ffmpeg=True)
    assert o["format_sort"][0] == "vcodec:av1"
    o = cli.build_options("/x", fmt="mp4", have_ffmpeg=True)
    assert "vcodec:h264" in o["format_sort"] and "aext:m4a" in o["format_sort"]


def test_default_video_has_no_forced_sort_or_postprocessing():
    o = cli.build_options("/x", have_ffmpeg=True)
    assert o["merge_output_format"] == "mp4" and "format_sort" not in o and pps(o) == []


def test_audio_formats_via_dash_f():
    o = cli.build_options("/x", fmt="flac", have_ffmpeg=True)
    assert pps(o) == [{"key": "FFmpegExtractAudio", "preferredcodec": "flac"}]  # lossless: no quality
    assert o["format"] == "bestaudio/best" and "merge_output_format" not in o
    o = cli.build_options("/x", fmt="mp3", audio_quality="320", have_ffmpeg=True)
    assert pps(o)[0]["preferredquality"] == "320"
    o = cli.build_options("/x", audio_only=True, have_ffmpeg=True)          # old -a behaviour
    assert pps(o)[0]["preferredcodec"] == "mp3" and pps(o)[0]["preferredquality"] == "0"


def test_audio_without_ffmpeg_takes_the_native_stream():
    assert cli.build_options("/x", fmt="m4a", have_ffmpeg=False)["format"].startswith("bestaudio[ext=m4a]")
    assert cli.build_options("/x", fmt="opus", have_ffmpeg=False)["format"].startswith("bestaudio[ext=webm]")
    assert "postprocessors" not in cli.build_options("/x", fmt="mp3", have_ffmpeg=False)


def test_select_overrides_automatic_choice():
    assert cli.build_options("/x", select="137+140", have_ffmpeg=True)["format"] == "137+140"


def test_audio_flag_with_video_format_is_a_usage_error(capsys):
    assert cli.main(["https://a.com/v", "-a", "-f", "mkv"]) == 2
    assert "can't be combined" in capsys.readouterr().out


def test_formats_command_without_url_lists_supported(capsys):
    assert cli.main(["formats"]) == 0
    out = capsys.readouterr().out
    assert "mkv" in out and "flac" in out and "av1" in out and "alac" not in out


def test_flags_reach_download(monkeypatch):
    got = {}
    monkeypatch.setattr(cli, "download", lambda url, out, q, a, p, c, **kw: got.update(kw) or 0)
    assert cli.main(["https://a.com/v", "-f", "mkv", "-c", "hevc", "--recode", "-s", "b"]) == 0
    assert got == dict(fmt="mkv", codec="h265", audio_quality=None, select="b", recode=True)
