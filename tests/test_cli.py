"""Offline tests for the Clipr CLI (no network needed)."""
import argparse

import pytest

from clipr import __version__
from clipr import cli


def test_entry_point_is_importable():
    # Regression test: 2.0.0 shipped an entry point (`cli:main`) pointing at a
    # module that was missing from the wheel.
    assert callable(cli.main)


@pytest.mark.parametrize("raw,expected", [
    ("youtu.be/abc", "https://youtu.be/abc"),
    ("https://vimeo.com/1", "https://vimeo.com/1"),
    ("  http://x.com/a/status/1 ", "http://x.com/a/status/1"),
    ("ytsearch:lofi", "ytsearch:lofi"),
])
def test_normalize_url(raw, expected):
    assert cli.normalize_url(raw) == expected


@pytest.mark.parametrize("raw,expected", [("720p", 720), ("1080", 1080), ("2160P", 2160)])
def test_parse_quality(raw, expected):
    assert cli.parse_quality(raw) == expected


def test_parse_quality_rejects_junk():
    with pytest.raises(argparse.ArgumentTypeError):
        cli.parse_quality("best")


def test_select_format():
    assert cli.select_format(None, False, True) == "bv*+ba/b/b"
    assert cli.select_format(720, False, True) == "bv*[height<=720]+ba/b[height<=720]/b"
    assert cli.select_format(720, False, False) == "b[height<=720]/b"  # no merge without ffmpeg
    assert cli.select_format(None, True, True) == "bestaudio/best"


def test_build_options_audio_with_ffmpeg():
    opts = cli.build_options("/tmp/out", audio_only=True, have_ffmpeg=True)
    assert opts["postprocessors"][0]["key"] == "FFmpegExtractAudio"
    assert opts["noplaylist"] is True
    assert opts["concurrent_fragment_downloads"] == 1


def test_build_options_video_without_ffmpeg_has_no_postprocessing():
    opts = cli.build_options("/tmp/out", have_ffmpeg=False, playlist=True)
    assert "postprocessors" not in opts
    assert "merge_output_format" not in opts
    assert opts["noplaylist"] is False


def test_main_without_url_returns_usage_error(capsys):
    assert cli.main([]) == 2
    assert "Please provide a video URL" in capsys.readouterr().out


def test_main_version(capsys):
    assert cli.main(["--version"]) == 0
    assert __version__ in capsys.readouterr().out


def test_detect_js_runtimes(monkeypatch):
    fake = {"node": "/usr/bin/node", "bun": "/usr/bin/bun"}
    monkeypatch.setattr(cli.shutil, "which", lambda name: fake.get(name))
    assert cli.detect_js_runtimes() == {
        "node": {"path": "/usr/bin/node"},
        "bun": {"path": "/usr/bin/bun"},
    }
    monkeypatch.setattr(cli.shutil, "which", lambda name: None)
    assert cli.detect_js_runtimes() == {}


def test_public_url_guard_blocks_private_targets():
    from utils.validators import is_public_url
    assert not is_public_url("http://127.0.0.1:8000/x")
    assert not is_public_url("http://10.1.2.3/x")
    assert not is_public_url("http://169.254.169.254/latest/meta-data/")
    assert not is_public_url("http://localhost/x")


def test_update_subcommand_is_not_treated_as_a_url(monkeypatch, capsys):
    calls = []
    monkeypatch.setattr(cli, "self_update", lambda: calls.append("update") or 0)
    assert cli.main(["update"]) == 0
    assert cli.main(["-U"]) == 0
    assert calls == ["update", "update"]
