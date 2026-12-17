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


def test_update_subcommand_is_not_treated_as_a_url(monkeypatch):
    calls = []
    monkeypatch.setattr(cli.commands, "self_update", lambda v: calls.append("update") or 0)
    assert cli.main(["update"]) == 0
    assert cli.main(["-U"]) == 0
    assert calls == ["update", "update"]


def test_version_command_does_not_import_yt_dlp(capsys):
    import sys
    sys.modules.pop("yt_dlp", None)
    assert cli.main(["version"]) == 0
    assert __version__ in capsys.readouterr().out
    assert "yt_dlp" not in sys.modules


def test_list_and_open_with_empty_folder(tmp_path, capsys):
    assert cli.main(["list", "-o", str(tmp_path)]) == 0
    assert "No downloads yet" in capsys.readouterr().out


def test_list_shows_newest_first(tmp_path, capsys):
    import os
    a = tmp_path / "old.mp4"; a.write_bytes(b"x" * 10)
    b = tmp_path / "sub"; b.mkdir(); c = b / "new.mkv"; c.write_bytes(b"y" * 10)
    os.utime(a, (1, 1))
    (tmp_path / "notes.txt").write_text("ignore me")
    assert cli.main(["list", "-o", str(tmp_path)]) == 0
    out = capsys.readouterr().out
    assert out.index("new.mkv") < out.index("old.mp4") and "notes.txt" not in out


def test_read_links_skips_blanks_and_comments(tmp_path):
    f = tmp_path / "links.txt"
    f.write_text("\ufeff# my list\nhttps://a.com/1\n\n  https://b.com/2  \n", encoding="utf-8")
    assert cli.commands.read_links(str(f)) == ["https://a.com/1", "https://b.com/2"]


def test_batch_runs_each_link_and_reports_failures(tmp_path, monkeypatch, capsys):
    f = tmp_path / "l.txt"; f.write_text("https://a.com/1\nhttps://b.com/2\n")
    seen = []
    monkeypatch.setattr(cli, "download", lambda url, *a, **k: seen.append(url) or (1 if "b.com" in url else 0))
    assert cli.main(["batch", str(f), "-o", str(tmp_path)]) == 1
    assert seen == ["https://a.com/1", "https://b.com/2"]
    assert "1 done" in capsys.readouterr().out


def test_info_audio_playlist_aliases_set_flags(monkeypatch):
    got = {}
    monkeypatch.setattr(cli, "show_info", lambda url, c=None: got.setdefault("info", url) and 0)
    monkeypatch.setattr(cli, "download", lambda url, out, q, audio, pl, c, **kw: got.update(audio=audio, pl=pl) or 0)
    assert cli.main(["info", "https://a.com/v"]) == 0 and got["info"] == "https://a.com/v"
    assert cli.main(["audio", "https://a.com/v"]) == 0 and got["audio"] is True
    assert cli.main(["playlist", "https://a.com/v"]) == 0 and got["pl"] is True


def test_update_command_upgrades_the_engine_too(monkeypatch):
    monkeypatch.setattr(cli.commands.sys, "prefix", "/home/u/.venv")
    cmd = cli.commands.update_command()
    assert "yt-dlp[default]" in cmd and "eager" in cmd


def test_update_command_uses_pipx_when_installed_with_pipx(monkeypatch):
    monkeypatch.setattr(cli.commands.sys, "prefix", "/home/u/.local/pipx/venvs/clipr-yt")
    assert cli.commands.update_command()[:2] == ["pipx", "upgrade"]


def test_find_urls_dedupes_and_strips_punctuation():
    text = "watch https://a.com/v?id=1, and (https://b.com/x). again https://a.com/v?id=1"
    assert cli.commands.find_urls(text) == ["https://a.com/v?id=1", "https://b.com/x"]
    assert cli.commands.find_urls("nothing here") == []


def test_paste_downloads_links_from_clipboard(monkeypatch, tmp_path):
    seen = []
    monkeypatch.setattr(cli.commands, "clipboard_text", lambda: "x https://a.com/1 y https://b.com/2")
    monkeypatch.setattr(cli, "download", lambda url, *a, **k: seen.append(url) or 0)
    assert cli.main(["paste", "-o", str(tmp_path)]) == 0
    assert seen == ["https://a.com/1", "https://b.com/2"]


def test_paste_without_link_or_clipboard(monkeypatch, tmp_path, capsys):
    monkeypatch.setattr(cli.commands, "clipboard_text", lambda: "just words")
    assert cli.main(["paste", "-o", str(tmp_path)]) == 1
    monkeypatch.setattr(cli.commands, "clipboard_text", lambda: None)
    assert cli.main(["paste", "-o", str(tmp_path)]) == 1


def test_clean_removes_only_partial_files(tmp_path, capsys):
    (tmp_path / "done.mp4").write_bytes(b"ok")
    (tmp_path / "a.mp4.part").write_bytes(b"x" * 5)
    sub = tmp_path / "pl"; sub.mkdir()
    (sub / "b.f137.mp4.part-Frag3").write_bytes(b"y")
    (sub / "c.ytdl").write_bytes(b"z")
    assert cli.main(["clean", "-o", str(tmp_path)]) == 1        # no tty, no -y -> refuses to delete
    assert (tmp_path / "a.mp4.part").exists()
    assert cli.main(["clean", "-y", "-o", str(tmp_path)]) == 0
    assert [p.name for p in tmp_path.rglob("*") if p.is_file()] == ["done.mp4"]


def test_check_reports_updates_without_installing(monkeypatch, capsys):
    monkeypatch.setattr(cli.commands, "latest_version", lambda dist="clipr-yt", timeout=4: "9.9.9")
    monkeypatch.setattr(cli.commands, "installed_version", lambda d: "1.0.0")
    called = []
    monkeypatch.setattr(cli.commands.subprocess, "call", lambda *a, **k: called.append(a) or 0)
    for argv in (["check"], ["check", "update"], ["update", "--check"]):
        assert cli.main(argv) == 0
    out = capsys.readouterr().out
    assert "→ 9.9.9 available" in out and "clipr update" in out
    assert called == []


def test_check_up_to_date_and_offline(monkeypatch, capsys):
    monkeypatch.setattr(cli.commands, "installed_version", lambda d: "5.0.0")
    monkeypatch.setattr(cli.commands, "latest_version", lambda dist="clipr-yt", timeout=4: "5.0.0")
    monkeypatch.setattr(cli, "__version__", "5.0.0")
    assert cli.main(["check"]) == 0 and "up to date" in capsys.readouterr().out
    monkeypatch.setattr(cli.commands, "latest_version", lambda dist="clipr-yt", timeout=4: None)
    assert cli.main(["check"]) == 1


def test_explain_error_dns_11001():
    msg = cli.explain_error("ERROR: [Errno 11001] getaddrinfo failed", "https://no-such-host.example/v")
    assert "no-such-host.example" in msg and "8.8.8.8" in msg
    assert cli.explain_error("ERROR: Unsupported URL: x") == "Unsupported URL: x"


def test_bare_word_is_not_treated_as_a_website(capsys):
    # Old behaviour: 'updat' became https://updat and failed with DNS error 11001.
    assert cli.main(["updat"]) == 2
    out = capsys.readouterr().out
    assert "not a link and not a Clipr command" in out and "Did you mean: clipr update" in out
    assert cli.looks_like_link("youtu.be/abc") and cli.looks_like_link("ytsearch:lofi")
    assert not cli.looks_like_link("update")
