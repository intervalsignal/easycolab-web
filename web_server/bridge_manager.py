"""Headless Google Colab bridge orchestration (wraps colab_bridge.py) for Web BFF."""
from __future__ import annotations

import asyncio
import json
import os
import secrets
import subprocess
import sys
import threading
import time
from collections import deque
from pathlib import Path
from typing import Any, AsyncIterator, Callable, Deque, Dict, List, Optional

from web_server.config import REPO_ROOT, SettingsStore, normalize_server_url

VALID_GPUS = {"G4", "H100", "A100", "L4", "T4"}


class BridgeManager:
    """Manages OAuth, headless Colab wake streaming, keepalive_daemon, and VM release."""

    def __init__(
        self,
        settings: SettingsStore,
        bridge_cmd_override: Optional[List[str]] = None,
        app_py_path: Optional[Path] = None,
    ) -> None:
        self._settings = settings
        self._bridge_cmd_override = bridge_cmd_override
        self._app_py_path = app_py_path or (REPO_ROOT / "app.py")
        self._lock = threading.RLock()

        # Cached official account telemetry (updated by auth_status / keepalive_daemon)
        self.account_state: Dict[str, Any] = {
            "logged_in": False,
            "email": "",
            "paid_balance": None,
            "burn_rate_hourly": None,
            "active_assignments": 0,
            "sessions": [],
            "ws_connected": False,
            "last_warning": "",
            "updated_at": 0.0,
        }

        # Wake process state & SSE pub/sub
        self._wake_running: bool = False
        self._wake_gpu: str = ""
        self._wake_url: str = ""
        self._wake_error: str = ""
        self._wake_logs: Deque[str] = deque(maxlen=200)
        self._wake_proc: Optional[subprocess.Popen] = None
        self._wake_subscribers: List[tuple[asyncio.AbstractEventLoop, asyncio.Queue]] = []

        # Managed background keepalive_daemon subprocess
        self._keepalive_proc: Optional[subprocess.Popen] = None
        self._keepalive_stop = threading.Event()
        self._keepalive_thread: Optional[threading.Thread] = None

    def _resolve_bridge_cmd(self) -> List[str]:
        if self._bridge_cmd_override is not None:
            return list(self._bridge_cmd_override)
        bridge_py = REPO_ROOT / "colab_bridge.py"
        candidates: List[Path] = [Path(sys.executable)]
        if sys.platform == "win32":
            candidates.append(REPO_ROOT / ".venv" / "Scripts" / "python.exe")
        else:
            candidates.append(REPO_ROOT / ".venv" / "bin" / "python")
        for py in candidates:
            if py.exists():
                return [str(py), str(bridge_py)]
        return [sys.executable, str(bridge_py)]

    @staticmethod
    def _bridge_env(extra: Optional[Dict[str, str]] = None) -> Dict[str, str]:
        env = os.environ.copy()
        env["PYTHONUTF8"] = "1"
        env["PYTHONIOENCODING"] = "utf-8"
        if extra:
            env.update(extra)
        return env

    def _run_bridge_json_sync(self, subargs: List[str], timeout: int = 45) -> Dict[str, Any]:
        cmd = self._resolve_bridge_cmd() + subargs
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            env=self._bridge_env(),
            timeout=timeout,
        )
        out = (proc.stdout or "").strip()
        for line in reversed(out.splitlines()):
            line = line.strip()
            if line.startswith("{") and line.endswith("}"):
                try:
                    return json.loads(line)
                except json.JSONDecodeError:
                    continue
        if proc.stderr:
            return {"ok": False, "error": proc.stderr.strip()[-400:]}
        return {"ok": False, "error": out or "Empty response from colab_bridge"}

    def _merge_account_payload(self, data: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            if "logged_in" in data:
                self.account_state["logged_in"] = bool(data["logged_in"])
            if data.get("email") is not None:
                self.account_state["email"] = str(data["email"] or "")
            if data.get("paid_balance") is not None:
                bal = float(data["paid_balance"])
                self.account_state["paid_balance"] = bal
                self._settings.set("totalBudgetCU", bal)
            if data.get("burn_rate_hourly") is not None:
                self.account_state["burn_rate_hourly"] = float(data["burn_rate_hourly"])
            if data.get("active_assignments") is not None:
                self.account_state["active_assignments"] = int(data["active_assignments"])
            if isinstance(data.get("sessions"), list):
                self.account_state["sessions"] = data["sessions"]
            if "ws_connected" in data:
                self.account_state["ws_connected"] = bool(data["ws_connected"])
            if "warning" in data:
                self.account_state["last_warning"] = str(data.get("warning") or "")
            self.account_state["updated_at"] = time.time()
            return dict(self.account_state)

    async def auth_status(self) -> Dict[str, Any]:
        try:
            data = await asyncio.to_thread(self._run_bridge_json_sync, ["auth_status"], 25)
        except Exception as exc:
            data = {"ok": False, "error": str(exc)}
        merged = self._merge_account_payload(data)
        if merged["logged_in"] and (merged["active_assignments"] > 0 or self._settings.get_server_url()):
            self.ensure_keepalive_daemon()
        return {**data, **merged, "ok": bool(data.get("ok", False))}

    async def auth_url(self) -> Dict[str, Any]:
        try:
            return await asyncio.to_thread(self._run_bridge_json_sync, ["auth_url"], 45)
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    async def auth_code(self, code: str) -> Dict[str, Any]:
        trimmed = (code or "").strip()
        if not trimmed:
            return {"ok": False, "logged_in": False, "error": "Authorization code is empty"}
        prev_email = self.account_state.get("email", "")
        was_logged = bool(self.account_state.get("logged_in", False))
        try:
            data = await asyncio.to_thread(self._run_bridge_json_sync, ["auth_code", trimmed], 45)
        except Exception as exc:
            return {"ok": False, "logged_in": False, "error": str(exc)}
        merged = self._merge_account_payload(data)
        if merged["logged_in"]:
            if was_logged and prev_email and merged["email"] and prev_email != merged["email"]:
                self.stop_keepalive_daemon()
                self._settings.update_public({"colabServerURL": ""})
            if merged["active_assignments"] > 0:
                self.ensure_keepalive_daemon()
        return {**data, **merged, "ok": bool(data.get("ok", False))}

    async def auth_logout(self) -> Dict[str, Any]:
        self.stop_keepalive_daemon()
        try:
            data = await asyncio.to_thread(self._run_bridge_json_sync, ["auth_logout"], 20)
        except Exception as exc:
            data = {"ok": False, "error": str(exc)}
        with self._lock:
            self.account_state.update(
                {
                    "logged_in": False,
                    "email": "",
                    "paid_balance": None,
                    "burn_rate_hourly": None,
                    "active_assignments": 0,
                    "sessions": [],
                    "ws_connected": False,
                    "last_warning": "",
                    "updated_at": time.time(),
                }
            )
        self._settings.update_public({"colabServerURL": ""})
        return {"ok": bool(data.get("ok", True)), **self.account_state}

    async def keepalive_once(self) -> Dict[str, Any]:
        try:
            data = await asyncio.to_thread(self._run_bridge_json_sync, ["keepalive"], 35)
        except Exception as exc:
            return {"ok": False, "error": str(exc)}
        merged = self._merge_account_payload(data)
        return {**data, **merged}

    # ── Background Keepalive Daemon ─────────────────────────────────────────

    def ensure_keepalive_daemon(self) -> None:
        with self._lock:
            if self._keepalive_proc is not None and self._keepalive_proc.poll() is None:
                return
            self._keepalive_stop.clear()
            t = threading.Thread(target=self._keepalive_daemon_runner, daemon=True, name="easycolab-keepalive")
            self._keepalive_thread = t
            t.start()

    def _keepalive_daemon_runner(self) -> None:
        cmd = self._resolve_bridge_cmd() + ["keepalive_daemon"]
        try:
            proc = subprocess.Popen(
                cmd,
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                text=True,
                encoding="utf-8",
                errors="replace",
                bufsize=1,
                env=self._bridge_env(),
            )
        except Exception:
            return
        with self._lock:
            self._keepalive_proc = proc
        try:
            assert proc.stdout is not None
            for raw in proc.stdout:
                if self._keepalive_stop.is_set():
                    break
                line = raw.strip()
                if line.startswith("KEEPALIVE_JSON:"):
                    line = line[len("KEEPALIVE_JSON:") :].strip()
                if line.startswith("{") and line.endswith("}"):
                    try:
                        payload = json.loads(line)
                        self._merge_account_payload(payload)
                    except Exception:
                        pass
        finally:
            try:
                if proc.stdin is not None:
                    proc.stdin.close()
            except Exception:
                pass
            try:
                if proc.stdout is not None:
                    proc.stdout.close()
            except Exception:
                pass
            try:
                if proc.poll() is None:
                    proc.terminate()
                    proc.wait(timeout=4)
            except Exception:
                try:
                    proc.kill()
                except Exception:
                    pass
            with self._lock:
                if self._keepalive_proc is proc:
                    self._keepalive_proc = None

    def stop_keepalive_daemon(self) -> None:
        self._keepalive_stop.set()
        with self._lock:
            proc = self._keepalive_proc
            self._keepalive_proc = None
            runner = self._keepalive_thread
            self._keepalive_thread = None
        if proc is not None and proc.stdin is not None:
            try:
                proc.stdin.close()
            except Exception:
                pass
        if proc is not None and proc.poll() is None:
            try:
                proc.terminate()
                proc.wait(timeout=4)
            except Exception:
                try:
                    proc.kill()
                except Exception:
                    pass
        if runner is not None and runner is not threading.current_thread():
            runner.join(timeout=2.0)
        if proc is not None and proc.stdout is not None:
            try:
                proc.stdout.close()
            except Exception:
                pass
        with self._lock:
            self.account_state["ws_connected"] = False

    # ── Headless Wake + SSE Streaming ───────────────────────────────────────

    def get_wake_state(self) -> Dict[str, Any]:
        with self._lock:
            return {
                "is_waking": self._wake_running,
                "gpu": self._wake_gpu,
                "url": self._wake_url,
                "error": self._wake_error,
                "logs": list(self._wake_logs),
                "keepalive_active": self._keepalive_proc is not None and self._keepalive_proc.poll() is None,
                "account": dict(self.account_state),
            }

    def _publish_wake_event(self, event_type: str, payload: Dict[str, Any]) -> None:
        item = {"type": event_type, **payload}
        with self._lock:
            subs = list(self._wake_subscribers)
        for loop, q in subs:
            if not loop.is_closed():
                loop.call_soon_threadsafe(q.put_nowait, item)

    def start_wake(self, gpu: str) -> Dict[str, Any]:
        chosen_gpu = (gpu or self._settings.get("wakeGPUChoiceV2", "G4") or "G4").strip().upper()
        if chosen_gpu not in VALID_GPUS:
            chosen_gpu = "G4"

        with self._lock:
            if self._wake_running:
                return {"ok": True, "already_running": True, "gpu": self._wake_gpu}
            if not self._app_py_path.exists():
                return {"ok": False, "error": f"Server script not found: {self._app_py_path}"}
            self._wake_running = True
            self._wake_gpu = chosen_gpu
            self._wake_url = ""
            self._wake_error = ""
            self._wake_logs.clear()

        self._settings.update_public({"wakeGPUChoiceV2": chosen_gpu})
        password = secrets.token_urlsafe(32)
        t = threading.Thread(
            target=self._wake_worker,
            args=(chosen_gpu, password),
            daemon=True,
            name="easycolab-wake",
        )
        t.start()
        return {"ok": True, "already_running": False, "gpu": chosen_gpu}

    def _wake_worker(self, gpu: str, password: str) -> None:
        cmd = self._resolve_bridge_cmd() + [
            "wake",
            "--gpu",
            gpu,
            "--app-py",
            str(self._app_py_path),
        ]
        acquired_url = ""
        error_msg = ""
        try:
            proc = subprocess.Popen(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                encoding="utf-8",
                errors="replace",
                bufsize=1,
                env=self._bridge_env({"EASYCOLAB_ADMIN_PASSWORD": password}),
            )
            with self._lock:
                self._wake_proc = proc
            assert proc.stdout is not None
            for raw_line in proc.stdout:
                line = raw_line.strip()
                if not line:
                    continue
                if line.startswith("WAKE_URL:"):
                    url = normalize_server_url(line[len("WAKE_URL:") :].strip())
                    if url:
                        acquired_url = url
                        self._settings.update_public({"colabServerURL": url})
                        self._settings.set_admin_password(url, password)
                        with self._lock:
                            self._wake_url = url
                            self._wake_logs.append(f"Tunnel URL acquired: {url}")
                        self._publish_wake_event("url", {"url": url, "hasAdminPassword": True})
                elif line.startswith("WAKE_ERROR:"):
                    err_txt = line[len("WAKE_ERROR:") :].strip()
                    error_msg = err_txt
                    with self._lock:
                        self._wake_error = err_txt
                        self._wake_logs.append(f"ERROR: {err_txt}")
                    self._publish_wake_event("error", {"message": err_txt})
                else:
                    clean = line.replace("WAKE_LOG:", "").strip()
                    if clean:
                        with self._lock:
                            self._wake_logs.append(clean)
                        self._publish_wake_event("log", {"message": clean})
            proc.wait(timeout=30)
            try:
                if proc.stdout is not None:
                    proc.stdout.close()
            except Exception:
                pass
        except Exception as exc:
            error_msg = str(exc)
            with self._lock:
                self._wake_error = error_msg
                self._wake_logs.append(f"ERROR: {error_msg}")
            self._publish_wake_event("error", {"message": error_msg})
        finally:
            with self._lock:
                self._wake_running = False
                self._wake_proc = None
            if acquired_url:
                self.ensure_keepalive_daemon()
            # Refresh account usage right after wake finishes
            try:
                status_data = self._run_bridge_json_sync(["auth_status"], timeout=20)
                self._merge_account_payload(status_data)
            except Exception:
                pass
            self._publish_wake_event(
                "done",
                {
                    "ok": bool(acquired_url) and not bool(error_msg),
                    "url": acquired_url,
                    "error": error_msg,
                    "account": dict(self.account_state),
                },
            )

    async def subscribe_wake_stream(self) -> AsyncIterator[str]:
        loop = asyncio.get_running_loop()
        q: asyncio.Queue = asyncio.Queue()
        sub = (loop, q)
        with self._lock:
            snapshot = self.get_wake_state()
            self._wake_subscribers.append(sub)
        try:
            yield f"data: {json.dumps({'type': 'snapshot', **snapshot}, ensure_ascii=False)}\n\n"
            if not snapshot["is_waking"]:
                return
            while True:
                try:
                    ev = await asyncio.wait_for(q.get(), timeout=15.0)
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
                    if not self._wake_running:
                        break
                    continue
                yield f"data: {json.dumps(ev, ensure_ascii=False)}\n\n"
                if ev.get("type") == "done":
                    break
        finally:
            with self._lock:
                if sub in self._wake_subscribers:
                    self._wake_subscribers.remove(sub)

    async def stop_all(self, remote_disconnect_fn: Optional[Callable[[], Any]] = None) -> Dict[str, Any]:
        self.stop_keepalive_daemon()
        with self._lock:
            wproc = self._wake_proc
        if wproc is not None and wproc.poll() is None:
            try:
                wproc.terminate()
            except Exception:
                pass

        if remote_disconnect_fn is not None:
            try:
                res = remote_disconnect_fn()
                if asyncio.iscoroutine(res):
                    await res
            except Exception:
                pass

        try:
            data = await asyncio.to_thread(self._run_bridge_json_sync, ["stop_all"], 60)
        except Exception as exc:
            data = {"ok": False, "error": str(exc)}

        self._settings.update_public({"colabServerURL": ""})
        with self._lock:
            self._wake_url = ""
            self._wake_error = ""
            self.account_state["active_assignments"] = int(data.get("active_assignments") or 0)
            self.account_state["burn_rate_hourly"] = float(data.get("burn_rate_hourly") or 0.0)
            if data.get("paid_balance") is not None:
                self.account_state["paid_balance"] = float(data["paid_balance"])
            self.account_state["sessions"] = []
            self.account_state["ws_connected"] = False
            self.account_state["updated_at"] = time.time()
            acc = dict(self.account_state)

        return {**data, **acc, "ok": bool(data.get("ok", True))}

    def shutdown(self) -> None:
        self.stop_keepalive_daemon()
        with self._lock:
            wproc = self._wake_proc
        if wproc is not None and wproc.poll() is None:
            try:
                wproc.terminate()
            except Exception:
                pass
