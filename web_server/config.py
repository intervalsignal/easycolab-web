"""Configuration & thread-safe JSON settings persistence for EasyColab Web Server."""
from __future__ import annotations

import json
import os
import secrets
import sys
import threading
from pathlib import Path
from typing import Any, Dict, Optional

REPO_ROOT = Path(__file__).resolve().parent.parent


def get_version() -> str:
    vf = REPO_ROOT / "VERSION"
    if vf.exists():
        try:
            txt = vf.read_text(encoding="utf-8").strip()
            if txt:
                return txt
        except Exception:
            pass
    return "1.1.0"


def get_data_dir() -> Path:
    env_dir = os.environ.get("EASYCOLAB_DATA_DIR", "").strip()
    if env_dir:
        root = Path(env_dir).expanduser()
    elif sys.platform == "win32":
        base = os.environ.get("LOCALAPPDATA") or os.environ.get("APPDATA")
        root = Path(base) / "EasyColab" if base else (Path.home() / "AppData" / "Local" / "EasyColab")
    elif sys.platform == "darwin":
        root = Path.home() / "Library" / "Application Support" / "EasyColab"
    else:
        root = Path.home() / ".config" / "EasyColab"
    root.mkdir(parents=True, exist_ok=True)
    return root


def get_media_dir() -> Path:
    env_dir = os.environ.get("EASYCOLAB_MEDIA_DIR", "").strip()
    if env_dir:
        save_dir = Path(env_dir).expanduser()
    elif os.environ.get("EASYCOLAB_DATA_DIR", "").strip():
        save_dir = Path(os.environ["EASYCOLAB_DATA_DIR"]).expanduser() / "media"
    elif sys.platform == "darwin":
        save_dir = Path.home() / "Movies" / "EasyColab"
    else:
        xdg_videos = os.environ.get("XDG_VIDEOS_DIR", "").strip()
        if xdg_videos and Path(xdg_videos).is_dir():
            videos_root = Path(xdg_videos)
        else:
            videos_root = Path.home() / "Videos"
        save_dir = videos_root / "EasyColab"
    save_dir.mkdir(parents=True, exist_ok=True)
    return save_dir


def get_web_dist_dir() -> Path:
    env_dist = os.environ.get("EASYCOLAB_WEB_DIST", "").strip()
    if env_dist:
        return Path(env_dist).expanduser()
    return REPO_ROOT / "web_app" / "dist"


def get_bind_host() -> str:
    return os.environ.get("EASYCOLAB_HOST", "127.0.0.1").strip() or "127.0.0.1"


def get_bind_port() -> int:
    try:
        return int(os.environ.get("EASYCOLAB_PORT", "8765"))
    except ValueError:
        return 8765


def get_web_access_password() -> str:
    return os.environ.get("EASYCOLAB_WEB_PASSWORD", "").strip()


def is_public_bind_unprotected() -> bool:
    host = get_bind_host().lower()
    is_loopback = host in {"127.0.0.1", "localhost", "::1"}
    return (not is_loopback) and (not bool(get_web_access_password()))


def normalize_server_url(raw: str) -> str:
    cleaned = (raw or "").strip()
    while cleaned.endswith("/"):
        cleaned = cleaned[:-1]
    return cleaned


class SettingsStore:
    """Thread-safe persistent settings matching EasyColab desktop schema."""

    PUBLIC_KEYS = {
        "language",
        "darkMode",
        "maskServerURL",
        "colabServerURL",
        "wakeGPUChoiceV2",
        "totalBudgetCU",
        "idleTimeoutMinutes",
        "qwenContextLengthK",
        "reasoningEffort",
        "apiAccessKey",
        "mediaElapsedSecondsMap",
        "hasSeenOnboardingGuide_v1",
        "combinedTelemetryChartMode",
        "hfToken",
        "customModels",
        "autoDownloadBrowser",
    }

    def __init__(self, path: Optional[Path] = None) -> None:
        self._lock = threading.RLock()
        self._path = path or (get_data_dir() / "settings.json")
        self._data: Dict[str, Any] = self._load()
        self._ensure_defaults()

    @property
    def path(self) -> Path:
        return self._path

    def _load(self) -> Dict[str, Any]:
        if self._path.exists():
            try:
                raw = json.loads(self._path.read_text(encoding="utf-8"))
                if isinstance(raw, dict):
                    return raw
            except Exception:
                pass
        return {}

    def _persist_locked(self) -> None:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self._path.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(self._data, ensure_ascii=False, indent=2), encoding="utf-8")
        try:
            os.chmod(tmp, 0o600)
        except Exception:
            pass
        os.replace(tmp, self._path)

    def _ensure_defaults(self) -> None:
        with self._lock:
            changed = False
            defaults: Dict[str, Any] = {
                "language": "zh",
                "darkMode": False,
                "maskServerURL": False,
                "colabServerURL": "",
                "wakeGPUChoiceV2": "G4",
                "totalBudgetCU": 2000.0,
                "idleTimeoutMinutes": 30,
                "qwenContextLengthK": 32,
                "reasoningEffort": "medium",
                "apiAccessKey": "sk-colab-" + secrets.token_hex(10),
                "mediaElapsedSecondsMap": {},
                "hasSeenOnboardingGuide_v1": False,
                "combinedTelemetryChartMode": False,
                "hfToken": "",
                "customModels": [],
                "adminPasswordsByURL": {},
                "autoDownloadBrowser": False,
            }
            for k, v in defaults.items():
                if k not in self._data or (k == "apiAccessKey" and not str(self._data[k]).strip()):
                    self._data[k] = v
                    changed = True
            if changed:
                try:
                    self._persist_locked()
                except Exception:
                    pass

    def get(self, key: str, default: Any = None) -> Any:
        with self._lock:
            return self._data.get(key, default)

    def set(self, key: str, value: Any) -> None:
        with self._lock:
            self._data[key] = value
            self._persist_locked()

    def update_public(self, patch: Dict[str, Any]) -> Dict[str, Any]:
        with self._lock:
            for k, v in patch.items():
                if k not in self.PUBLIC_KEYS:
                    continue
                if k == "colabServerURL":
                    v = normalize_server_url(str(v or ""))
                elif k == "wakeGPUChoiceV2":
                    if v not in {"G4", "H100", "A100", "L4", "T4"}:
                        continue
                elif k == "idleTimeoutMinutes":
                    if int(v) not in {0, 15, 30, 60}:
                        continue
                    v = int(v)
                elif k == "qwenContextLengthK":
                    v = max(4, min(256, int(v)))
                elif k == "reasoningEffort":
                    if v not in {"low", "medium", "high", "xhigh"}:
                        continue
                elif k == "language":
                    v = "en" if str(v).strip().lower().startswith("en") else "zh"
                self._data[k] = v
            self._persist_locked()
            return self.export_public()

    def get_server_url(self) -> str:
        with self._lock:
            return normalize_server_url(str(self._data.get("colabServerURL", "")))

    def get_admin_password(self, url: Optional[str] = None) -> str:
        with self._lock:
            target = normalize_server_url(url if url is not None else str(self._data.get("colabServerURL", "")))
            if not target:
                return ""
            pw_map = self._data.get("adminPasswordsByURL")
            if isinstance(pw_map, dict):
                return str(pw_map.get(target, "") or "")
            return ""

    def set_admin_password(self, url: str, password: str) -> None:
        target = normalize_server_url(url)
        if not target:
            return
        with self._lock:
            pw_map = dict(self._data.get("adminPasswordsByURL") or {})
            cleaned = (password or "").strip()
            if cleaned:
                pw_map[target] = cleaned
            else:
                pw_map.pop(target, None)
            self._data["adminPasswordsByURL"] = pw_map
            self._persist_locked()

    def record_media_elapsed(self, filename: str, elapsed: float) -> None:
        if elapsed <= 0:
            return
        with self._lock:
            el_map = dict(self._data.get("mediaElapsedSecondsMap") or {})
            el_map[filename] = round(float(elapsed), 2)
            self._data["mediaElapsedSecondsMap"] = el_map
            self._persist_locked()

    def export_public(self) -> Dict[str, Any]:
        with self._lock:
            out = {k: self._data.get(k) for k in self.PUBLIC_KEYS}
            cur_url = self.get_server_url()
            pw = self.get_admin_password(cur_url)
            out["hasAdminPassword"] = bool(pw)
            out["adminPasswordLength"] = len(pw)
            out["mediaDir"] = str(get_media_dir())
            out["version"] = get_version()
            out["unprotectedPublicBind"] = is_public_bind_unprotected()
            return out
