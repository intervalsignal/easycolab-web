"""Local media auto-save, gallery listing, Range serving, and ComfyUI output sync."""
from __future__ import annotations

import os
import urllib.parse
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from fastapi import HTTPException
from fastapi.responses import FileResponse

from web_server.config import SettingsStore, get_media_dir
from web_server.vm_proxy import build_basic_auth_header, send_hardened_request, validate_https_origin

ALLOWED_MEDIA_EXTS = {".mp4", ".webm", ".png", ".jpg", ".jpeg", ".webp", ".gif"}
MIME_BY_EXT = {
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
}


def sanitize_filename(filename: str) -> str:
    raw = (filename or "").strip()
    if not raw or "/" in raw or "\\" in raw or ".." in raw or raw.startswith("."):
        raise HTTPException(status_code=400, detail="Invalid media filename")
    safe = Path(raw).name
    if safe != raw or Path(safe).suffix.lower() not in ALLOWED_MEDIA_EXTS:
        raise HTTPException(status_code=400, detail="Unsupported or unsafe media filename")
    return safe


class MediaManager:
    def __init__(self, settings: SettingsStore, media_dir: Optional[Path] = None) -> None:
        self._settings = settings
        self._media_dir = media_dir or get_media_dir()
        self._media_dir.mkdir(parents=True, exist_ok=True)

    @property
    def media_dir(self) -> Path:
        self._media_dir.mkdir(parents=True, exist_ok=True)
        return self._media_dir

    def list_media(self) -> List[Dict[str, Any]]:
        elapsed_map = self._settings.get("mediaElapsedSecondsMap") or {}
        items: List[Dict[str, Any]] = []
        for entry in self.media_dir.iterdir():
            if not entry.is_file():
                continue
            ext = entry.suffix.lower()
            if ext not in ALLOWED_MEDIA_EXTS:
                continue
            try:
                st = entry.stat()
            except OSError:
                continue
            encoded = urllib.parse.quote(entry.name)
            items.append(
                {
                    "filename": entry.name,
                    "is_image": ext not in {".mp4", ".webm"},
                    "size_bytes": st.st_size,
                    "created_ts": st.st_mtime,
                    "elapsed_seconds": elapsed_map.get(entry.name),
                    "url": f"/api/local/media/{encoded}",
                }
            )
        items.sort(key=lambda x: x["created_ts"], reverse=True)
        return items

    def get_media_response(self, filename: str, download: bool = False) -> FileResponse:
        safe = sanitize_filename(filename)
        target = (self.media_dir / safe).resolve()
        if target.parent != self.media_dir.resolve() or not target.is_file():
            raise HTTPException(status_code=404, detail="Media file not found")
        mime = MIME_BY_EXT.get(target.suffix.lower(), "application/octet-stream")
        if download:
            return FileResponse(path=str(target), media_type=mime, filename=safe)
        return FileResponse(path=str(target), media_type=mime)

    def delete_media(self, filename: str) -> Dict[str, Any]:
        safe = sanitize_filename(filename)
        target = (self.media_dir / safe).resolve()
        if target.parent != self.media_dir.resolve() or not target.is_file():
            raise HTTPException(status_code=404, detail="Media file not found")
        target.unlink()
        return {"ok": True, "deleted": safe}

    async def save_from_vm(
        self,
        vm_path: str,
        filename: str,
        elapsed_seconds: Optional[float] = None,
    ) -> Dict[str, Any]:
        safe = sanitize_filename(Path(filename).name)
        base_url = self._settings.get_server_url()
        password = self._settings.get_admin_password(base_url)
        if not base_url or not password:
            raise HTTPException(status_code=400, detail="Colab server not connected or management password missing")
        try:
            _, clean_base = validate_https_origin(base_url)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

        rel = (vm_path or "").strip()
        if rel.startswith("https://") or rel.startswith("http://"):
            parsed = urllib.parse.urlsplit(rel)
            rel = parsed.path + (f"?{parsed.query}" if parsed.query else "")
        if not rel.startswith("/"):
            rel = f"/{rel}"

        dst = self.media_dir / safe
        tmp = self.media_dir / f".{safe}.part"
        timeout = httpx.Timeout(connect=15.0, read=240.0, write=30.0, pool=15.0)
        async with httpx.AsyncClient(timeout=timeout, trust_env=True) as client:
            resp = await send_hardened_request(
                client=client,
                method="GET",
                base_url=clean_base,
                rel_path=rel,
                headers={"Authorization": build_basic_auth_header(password)},
                stream=True,
            )
            try:
                if resp.status_code != 200:
                    raise HTTPException(status_code=resp.status_code, detail="Failed to download media from Colab VM")
                total_bytes = 0
                with tmp.open("wb") as fh:
                    async for chunk in resp.aiter_bytes(chunk_size=131072):
                        if chunk:
                            fh.write(chunk)
                            total_bytes += len(chunk)
                if total_bytes <= 0:
                    raise HTTPException(status_code=502, detail="Downloaded media file was empty")
                os.replace(tmp, dst)
            except Exception:
                if tmp.exists():
                    try:
                        tmp.unlink()
                    except OSError:
                        pass
                raise
            finally:
                await resp.aclose()

        if elapsed_seconds is not None and elapsed_seconds > 0:
            self._settings.record_media_elapsed(safe, float(elapsed_seconds))

        encoded = urllib.parse.quote(safe)
        st = dst.stat()
        return {
            "ok": True,
            "item": {
                "filename": safe,
                "is_image": dst.suffix.lower() not in {".mp4", ".webm"},
                "size_bytes": st.st_size,
                "created_ts": st.st_mtime,
                "elapsed_seconds": elapsed_seconds,
                "url": f"/api/local/media/{encoded}",
            },
        }

    async def pull_comfy_media(self, rel_path: str, filename: str) -> Dict[str, Any]:
        clean_rel = "/".join(urllib.parse.quote(seg, safe="") for seg in (rel_path or "").split("/") if seg)
        if not clean_rel:
            raise HTTPException(status_code=400, detail="Missing ComfyUI relative media path")
        save_name = "comfy_" + Path(filename or rel_path).name
        return await self.save_from_vm(
            vm_path=f"/minimax_api/comfyui/output_media/{clean_rel}",
            filename=save_name,
            elapsed_seconds=None,
        )
