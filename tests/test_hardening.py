"""Regression tests for the pre-2.4.0 security / Windows / compatibility review."""
import http.server
import io
import threading

import pytest

from clipr import cli, commands
from clipr.fallback import candidate_urls


# ---------------------------------------------------------------- SSRF in the page-scan fallback
@pytest.fixture
def local_site():
    class H(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            if self.path == "/page":
                body = (b'<video src="/ok.mp4"></video>'
                        b'<source src="http://169.254.169.254/latest/evil.mp4">'
                        b'<source src="http://10.0.0.5/internal.mp4">')
                self.send_response(200); self.send_header("Content-Type", "text/html"); self.end_headers()
                self.wfile.write(body)
            elif self.path == "/redir":
                self.send_response(302); self.send_header("Location", "http://169.254.169.254/x"); self.end_headers()
            else:
                self.send_response(404); self.end_headers()

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{srv.server_address[1]}"
    srv.shutdown()


def test_candidates_are_filtered_by_url_ok(local_site):
    allow = lambda u: "169.254" not in u and "10.0.0." not in u  # noqa: E731
    assert candidate_urls(local_site + "/page", url_ok=allow) == [local_site + "/ok.mp4"]
    assert len(candidate_urls(local_site + "/page")) == 3          # CLI (no guard) keeps everything


def test_redirect_to_blocked_address_is_refused(local_site):
    assert candidate_urls(local_site + "/redir", url_ok=lambda u: "169.254" not in u) == []


# ---------------------------------------------------------------- web server exposure
def test_resolve_host_defaults_to_loopback_locally():
    pytest.importorskip("flask")
    import app
    assert app.resolve_host({}) == "127.0.0.1"                       # `python app.py` on a laptop
    assert app.resolve_host({"PORT": "8080"}) == "0.0.0.0"           # container / Railway
    assert app.resolve_host({"HOST": "10.1.1.1", "PORT": "1"}) == "10.1.1.1"


def test_web_api_rejects_private_targets(monkeypatch):
    pytest.importorskip("flask")
    monkeypatch.delenv("CLIPR_ALLOW_PRIVATE", raising=False)
    import app
    c = app.app.test_client()
    for path in ("/api/info", "/api/download"):
        r = c.post(path, json={"url": "http://127.0.0.1:9/x.mp4"})
        assert r.status_code == 400 and "private" in r.get_json()["error"]


def test_no_cors_headers_by_default():
    pytest.importorskip("flask")
    import app
    r = app.app.test_client().get("/api/formats", headers={"Origin": "https://evil.example"})
    assert "Access-Control-Allow-Origin" not in r.headers


# ---------------------------------------------------------------- clean is conservative
def test_clean_ignores_generic_tmp_files_and_refuses_home(tmp_path, monkeypatch, capsys):
    (tmp_path / "other-app.tmp").write_bytes(b"x")
    (tmp_path / "x.temp").write_bytes(b"x")
    (tmp_path / "v.mp4.part").write_bytes(b"x")
    assert commands.clean_partials(str(tmp_path), yes=True) == 0
    assert sorted(p.name for p in tmp_path.iterdir()) == ["other-app.tmp", "x.temp"]
    monkeypatch.setenv("HOME", str(tmp_path)); monkeypatch.setenv("USERPROFILE", str(tmp_path))
    assert commands.clean_partials(str(tmp_path), yes=True) == 2
    assert "Refusing" in capsys.readouterr().out


# ---------------------------------------------------------------- Windows
def test_windows_update_launcher_needs_no_shell_quoting():
    cmd = ["C:\\Users\\IQBAL SINGH\\py thon\\python.exe", "-m", "pip", "install", "-U", "clipr-yt", "a&b"]
    launcher = commands.windows_update_launcher(cmd)
    assert launcher[1] == "-c" and launcher[3:] == cmd              # passed as separate arguments
    assert "cmd" not in launcher[0].lower().split("\\")[-1]


def test_self_update_on_windows_spawns_new_console_and_returns(monkeypatch):
    spawned = {}
    monkeypatch.setattr(commands, "_is_windows", lambda: True)
    monkeypatch.setattr(commands, "latest_version", lambda *a, **k: None)
    monkeypatch.setattr(commands.subprocess, "Popen", lambda args, **kw: spawned.update(args=args, kw=kw))
    monkeypatch.setattr(commands.subprocess, "call", lambda *a, **k: pytest.fail("must not block on Windows"))
    assert commands.self_update("1.0.0") == 0
    assert "pip" in spawned["args"] and "creationflags" in spawned["kw"]


def test_console_that_cannot_print_emoji_does_not_crash(monkeypatch):
    legacy = io.TextIOWrapper(io.BytesIO(), encoding="cp1252", errors="strict")
    monkeypatch.setattr(cli.sys, "stdout", legacy)
    assert cli.main(["formats"]) == 0                                 # prints emoji; must not raise
    legacy.flush()


def test_windows_path_budget_stays_under_260():
    tmpl = cli.build_options("C:\\Users\\Somebody Long\\Downloads\\Clipr")["outtmpl"]["pl_video"]
    worst = len("C:\\Users\\Somebody Long\\Downloads\\Clipr\\") + 60 + 1 + len("001 - ") + 100 + len(" [abcdefghijk]") + len(".webm")
    assert worst < 260 and ".60B" in tmpl and ".100B" in tmpl


# ---------------------------------------------------------------- Python 3.9
def test_validators_annotations_are_py39_safe():
    import pathlib
    src = pathlib.Path("utils/validators.py").read_text()
    assert "from __future__ import annotations" in src             # `str | None` needs 3.10 otherwise


# ---------------------------------------------------------------- formats listing
def test_formats_listing_prints_streams(monkeypatch, capsys):
    import yt_dlp

    class Fake:
        def __init__(self, opts): pass
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def extract_info(self, url, download=False):
            return {"title": "T", "formats": [
                {"format_id": "137", "ext": "mp4", "resolution": "1920x1080", "fps": 30,
                 "vcodec": "avc1.640028", "acodec": "none", "filesize": 5242880},
                {"format_id": "140", "ext": "m4a", "vcodec": "none", "acodec": "mp4a.40.2"}]}

    monkeypatch.setattr(yt_dlp, "YoutubeDL", Fake)
    cli.show_formats("https://a.com/v")
    out = capsys.readouterr().out
    assert "137" in out and "avc1" in out and "5.0 MB" in out and "audio only" in out and "-s ID" in out
