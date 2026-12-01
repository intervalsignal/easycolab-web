"""Optional HMAC-signed session cookie gate for self-hosted personal server deployment."""
from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import time
from collections import defaultdict, deque
from pathlib import Path
from typing import Deque, Dict, Optional

from fastapi import Request, Response

from web_server.config import get_data_dir, get_web_access_password, is_public_bind_unprotected

SESSION_COOKIE_NAME = "easycolab_web_session"
SESSION_TTL_SECONDS = 7 * 24 * 3600  # 7 days
_RATE_LIMIT_WINDOW = 300.0
_RATE_LIMIT_MAX_FAILS = 10


class WebAuthManager:
    """Manages optional single-user Web access password & signed HttpOnly session cookies."""

    def __init__(self, secret_path: Optional[Path] = None, password_override: Optional[str] = None) -> None:
        self._password_override = password_override
        self._secret_path = secret_path or (get_data_dir() / ".web_session_secret")
        self._signing_key = self._load_or_create_secret()
        self._failed_attempts: Dict[str, Deque[float]] = defaultdict(deque)

    @property
    def configured_password(self) -> str:
        if self._password_override is not None:
            return self._password_override.strip()
        return get_web_access_password()

    @property
    def is_enabled(self) -> bool:
        return bool(self.configured_password)

    def _load_or_create_secret(self) -> bytes:
        if self._secret_path.exists():
            try:
                raw = self._secret_path.read_text(encoding="utf-8").strip()
                if len(raw) >= 32:
                    return raw.encode("utf-8")
            except Exception:
                pass
        key = secrets.token_hex(32)
        try:
            self._secret_path.parent.mkdir(parents=True, exist_ok=True)
            self._secret_path.write_text(key, encoding="utf-8")
            os.chmod(self._secret_path, 0o600)
        except Exception:
            pass
        return key.encode("utf-8")

    def _sign(self, payload: str) -> str:
        # Bind signature to current configured password hash so changing EASYCOLAB_WEB_PASSWORD invalidates old cookies
        pw_digest = hashlib.sha256(self.configured_password.encode("utf-8")).hexdigest()[:16]
        msg = f"{payload}:{pw_digest}".encode("utf-8")
        return hmac.new(self._signing_key, msg, hashlib.sha256).hexdigest()

    def create_token(self) -> str:
        exp = int(time.time()) + SESSION_TTL_SECONDS
        nonce = secrets.token_hex(12)
        payload = f"{exp}.{nonce}"
        sig = self._sign(payload)
        return f"{payload}.{sig}"

    def verify_token(self, token: Optional[str]) -> bool:
        if not self.is_enabled:
            return True
        if not token or token.count(".") != 2:
            return False
        exp_str, nonce, sig = token.split(".", 2)
        if not exp_str.isdigit() or not nonce:
            return False
        if int(exp_str) < int(time.time()):
            return False
        expected = self._sign(f"{exp_str}.{nonce}")
        return hmac.compare_digest(sig, expected)

    def is_request_authenticated(self, request: Request) -> bool:
        if not self.is_enabled:
            return True
        token = request.cookies.get(SESSION_COOKIE_NAME)
        return self.verify_token(token)

    def is_rate_limited(self, client_ip: str) -> bool:
        now = time.time()
        q = self._failed_attempts[client_ip]
        while q and (now - q[0]) > _RATE_LIMIT_WINDOW:
            q.popleft()
        return len(q) >= _RATE_LIMIT_MAX_FAILS

    def verify_password(self, provided: str, client_ip: str) -> bool:
        if not self.is_enabled:
            return True
        if self.is_rate_limited(client_ip):
            return False
        ok = hmac.compare_digest((provided or "").encode("utf-8"), self.configured_password.encode("utf-8"))
        if ok:
            self._failed_attempts.pop(client_ip, None)
        else:
            self._failed_attempts[client_ip].append(time.time())
        return ok

    @staticmethod
    def _is_https_request(request: Request) -> bool:
        xf_proto = (request.headers.get("x-forwarded-proto") or "").split(",")[0].strip().lower()
        return xf_proto == "https" or request.url.scheme == "https"

    def set_session_cookie(self, response: Response, request: Request) -> None:
        token = self.create_token()
        response.set_cookie(
            key=SESSION_COOKIE_NAME,
            value=token,
            max_age=SESSION_TTL_SECONDS,
            httponly=True,
            samesite="lax",
            secure=self._is_https_request(request),
            path="/",
        )

    def clear_session_cookie(self, response: Response) -> None:
        response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")

    def status_dict(self, request: Request) -> dict:
        return {
            "auth_required": self.is_enabled,
            "authenticated": self.is_request_authenticated(request),
            "unprotected_public_bind": is_public_bind_unprotected(),
        }
