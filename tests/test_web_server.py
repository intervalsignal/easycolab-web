"""Unit & integration tests for EasyColab Web Platform backend (web_server)."""
from __future__ import annotations

import json
import sys
import tempfile
import textwrap
import unittest
from pathlib import Path
from unittest import mock

try:
    from fastapi.testclient import TestClient
    import httpx
    HAS_WEB_DEPS = True
except ImportError:
    HAS_WEB_DEPS = False

if HAS_WEB_DEPS:
    from web_server.main import create_app
    from web_server.vm_proxy import send_hardened_request, validate_https_origin


FAKE_BRIDGE_SCRIPT = textwrap.dedent(
    """\
    import json, os, sys
    cmd = sys.argv[1]
    if cmd == "auth_status":
        print(json.dumps({
            "ok": True,
            "logged_in": True,
            "email": "studio@example.com",
            "paid_balance": 128.5,
            "burn_rate_hourly": 0.0,
            "active_assignments": 0,
            "sessions": [],
        }))
    elif cmd == "auth_url":
        print(json.dumps({"ok": True, "auth_url": "https://accounts.google.com/o/oauth2/auth?mock=1"}))
    elif cmd == "auth_code":
        code = sys.argv[2]
        if code == "good-code":
            print(json.dumps({
                "ok": True,
                "logged_in": True,
                "email": "studio@example.com",
                "paid_balance": 128.5,
                "burn_rate_hourly": 0.0,
                "active_assignments": 0,
                "sessions": [],
            }))
        else:
            print(json.dumps({"ok": False, "logged_in": False, "error": "Invalid code"}))
    elif cmd == "auth_logout":
        print(json.dumps({"ok": True, "logged_in": False, "email": ""}))
    elif cmd == "wake":
        pw = os.environ.get("EASYCOLAB_ADMIN_PASSWORD", "")
        assert len(pw) >= 24, "Missing admin password"
        print("WAKE_LOG:Checking existing Colab runtimes...", flush=True)
        print("WAKE_URL:https://mock-runtime.gradio.live", flush=True)
    elif cmd == "keepalive":
        print(json.dumps({"ok": True, "logged_in": True, "paid_balance": 128.0, "burn_rate_hourly": 1.5, "active_assignments": 1}))
    elif cmd == "keepalive_daemon":
        import time
        print("KEEPALIVE_JSON:" + json.dumps({"ok": True, "logged_in": True, "ws_connected": True, "paid_balance": 128.0, "burn_rate_hourly": 1.5, "active_assignments": 1}), flush=True)
        sys.stdin.read()
    elif cmd == "stop_all":
        print(json.dumps({"ok": True, "message": "All runtimes released", "paid_balance": 128.0, "burn_rate_hourly": 0.0, "active_assignments": 0}))
    """
)


@unittest.skipUnless(HAS_WEB_DEPS, "requires web_server dependencies (fastapi, httpx)")
class WebServerTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory(prefix="easycolab-web-test-")
        self.root = Path(self.tmp.name)
        self.fake_bridge = self.root / "fake_bridge.py"
        self.fake_bridge.write_text(FAKE_BRIDGE_SCRIPT, encoding="utf-8")
        self.fake_app_py = self.root / "app.py"
        self.fake_app_py.write_text("# mock app.py\n", encoding="utf-8")
        self.dist_dir = self.root / "dist"
        self.dist_dir.mkdir(parents=True, exist_ok=True)
        (self.dist_dir / "index.html").write_text("<!doctype html><div id='root'>EasyColab</div>", encoding="utf-8")
        self.media_dir = self.root / "media"
        self.media_dir.mkdir(parents=True, exist_ok=True)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def _make_client(self, web_password: str = "") -> TestClient:
        app = create_app(
            settings_path=self.root / "settings.json",
            media_dir=self.media_dir,
            secret_path=self.root / ".session_secret",
            web_password_override=web_password,
            bridge_cmd_override=[sys.executable, str(self.fake_bridge)],
            app_py_path=self.fake_app_py,
            web_dist_dir=self.dist_dir,
        )
        return TestClient(app)

    def test_health_and_spa_serving(self) -> None:
        with self._make_client() as client:
            r = client.get("/api/health")
            self.assertEqual(r.status_code, 200)
            self.assertTrue(r.json()["ok"])

            spa = client.get("/")
            self.assertEqual(spa.status_code, 200)
            self.assertIn("EasyColab", spa.text)

            spa_sub = client.get("/workspace/comfyui")
            self.assertEqual(spa_sub.status_code, 200)
            self.assertIn("EasyColab", spa_sub.text)

    def test_web_auth_gate_cookie_lifecycle(self) -> None:
        with self._make_client(web_password="super-secret-password") as client:
            st = client.get("/api/web_auth/status").json()
            self.assertTrue(st["auth_required"])
            self.assertFalse(st["authenticated"])

            # Protected routes reject unauthenticated callers
            self.assertEqual(client.get("/api/settings").status_code, 401)
            self.assertEqual(client.get("/api/bridge/auth/status").status_code, 401)

            # Wrong password fails
            self.assertEqual(client.post("/api/web_auth/login", json={"password": "wrong"}).status_code, 401)

            # Correct password issues HttpOnly cookie and unlocks /api/*
            ok = client.post("/api/web_auth/login", json={"password": "super-secret-password"})
            self.assertEqual(ok.status_code, 200)
            self.assertEqual(client.get("/api/settings").status_code, 200)

            # Tampered cookie fails
            client.cookies.set("easycolab_web_session", "9999999999.deadbeef.badsignature")
            self.assertEqual(client.get("/api/settings").status_code, 401)

    def test_bridge_oauth_wake_sse_and_stop_all(self) -> None:
        with self._make_client() as client:
            auth_st = client.get("/api/bridge/auth/status").json()
            self.assertTrue(auth_st["logged_in"])
            self.assertEqual(auth_st["email"], "studio@example.com")
            self.assertAlmostEqual(auth_st["paid_balance"], 128.5)

            url_res = client.post("/api/bridge/auth/url").json()
            self.assertTrue(url_res["ok"])
            self.assertIn("accounts.google.com", url_res["auth_url"])

            bad_code = client.post("/api/bridge/auth/code", json={"code": "bad"}).json()
            self.assertFalse(bad_code["logged_in"])

            good_code = client.post("/api/bridge/auth/code", json={"code": "good-code"}).json()
            self.assertTrue(good_code["logged_in"])

            # Trigger headless wake & consume SSE stream
            wake_res = client.post("/api/bridge/wake", json={"gpu": "G4"}).json()
            self.assertTrue(wake_res["ok"])

            events = []
            with client.stream("GET", "/api/bridge/wake/stream") as stream:
                self.assertEqual(stream.status_code, 200)
                for line in stream.iter_lines():
                    if line.startswith("data: "):
                        events.append(json.loads(line[6:]))

            # Verify URL + 32-byte admin password were saved automatically
            settings = client.get("/api/settings").json()
            self.assertEqual(settings["colabServerURL"], "https://mock-runtime.gradio.live")
            self.assertTrue(settings["hasAdminPassword"])
            self.assertGreaterEqual(settings["adminPasswordLength"], 24)
            # Admin password must NOT appear in public settings
            self.assertNotIn("adminPasswordsByURL", settings)

            reveal = client.post("/api/settings/admin-password/reveal").json()
            self.assertEqual(reveal["username"], "easycolab")
            self.assertGreaterEqual(len(reveal["password"]), 24)

            # Stop all runtimes clears URL
            stop_res = client.post("/api/bridge/stop_all").json()
            self.assertTrue(stop_res["ok"])
            self.assertEqual(stop_res["active_assignments"], 0)
            self.assertEqual(client.get("/api/settings").json()["colabServerURL"], "")

    def test_vm_proxy_security_guards(self) -> None:
        # Must reject http:// and embedded userinfo
        with self.assertRaises(ValueError):
            validate_https_origin("http://insecure.gradio.live")
        with self.assertRaises(ValueError):
            validate_https_origin("https://user:pass@evil.gradio.live")
        origin, cleaned = validate_https_origin("https://Good.Gradio.Live/")
        self.assertEqual(origin, ("good.gradio.live", 443))
        self.assertEqual(cleaned, "https://Good.Gradio.Live")

        # Cross-origin 302 redirect must be blocked with HTTP 502
        async def _run_redirect_check() -> None:
            def handler(req: httpx.Request) -> httpx.Response:
                if req.url.host == "good.gradio.live":
                    return httpx.Response(302, headers={"Location": "https://evil.example/steal"})
                return httpx.Response(200, text="should never reach")

            transport = httpx.MockTransport(handler)
            async with httpx.AsyncClient(transport=transport) as async_client:
                await send_hardened_request(
                    client=async_client,
                    method="GET",
                    base_url="https://good.gradio.live",
                    rel_path="/minimax_api/status",
                    headers={},
                )

        import asyncio
        from fastapi import HTTPException

        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(_run_redirect_check())
        self.assertEqual(ctx.exception.status_code, 502)

    def test_local_media_gallery_and_path_traversal_defense(self) -> None:
        sample = self.media_dir / "render_001.png"
        sample.write_bytes(b"\x89PNG\r\n\x1a\nfake-png-bytes")

        with self._make_client() as client:
            listing = client.get("/api/local/media").json()
            self.assertEqual(len(listing["items"]), 1)
            self.assertEqual(listing["items"][0]["filename"], "render_001.png")
            self.assertTrue(listing["items"][0]["is_image"])

            fetched = client.get("/api/local/media/render_001.png")
            self.assertEqual(fetched.status_code, 200)
            self.assertEqual(fetched.content, b"\x89PNG\r\n\x1a\nfake-png-bytes")

            # Block traversal & unsupported file extensions
            self.assertIn(client.get("/api/local/media/..%2Fsettings.json").status_code, (400, 404))
            self.assertEqual(client.get("/api/local/media/secret.json").status_code, 400)
            self.assertEqual(client.delete("/api/local/media/secret.json").status_code, 400)

            deleted = client.delete("/api/local/media/render_001.png")
            self.assertEqual(deleted.status_code, 200)
            self.assertEqual(len(client.get("/api/local/media").json()["items"]), 0)

    def test_vm_proxy_injects_basic_auth_and_strips_cross_site_headers(self) -> None:
        with self._make_client() as client:
            client.put("/api/settings", json={"colabServerURL": "https://test-vm.gradio.live"})
            client.post(
                "/api/settings/admin-password",
                json={"url": "https://test-vm.gradio.live", "password": "A" * 32},
            )

            captured = {}

            async def fake_send(self_client, request, **kwargs):
                captured["url"] = str(request.url)
                captured["headers"] = dict(request.headers)
                return httpx.Response(
                    200,
                    json={"gpu_name": "NVIDIA RTX PRO 6000", "vram_total_gb": 96.0},
                    request=request,
                )

            with mock.patch.object(httpx.AsyncClient, "send", new=fake_send):
                resp = client.get(
                    "/api/vm/minimax_api/status?model_id=minimax_h3",
                    headers={"Origin": "http://localhost:8765", "Sec-Fetch-Site": "cross-site"},
                )
            self.assertEqual(resp.status_code, 200)
            self.assertEqual(resp.json()["gpu_name"], "NVIDIA RTX PRO 6000")
            self.assertTrue(captured["headers"]["authorization"].startswith("Basic "))
            self.assertNotIn("origin", {k.lower() for k in captured["headers"]})
            self.assertNotIn("sec-fetch-site", {k.lower() for k in captured["headers"]})


if __name__ == "__main__":
    unittest.main()
