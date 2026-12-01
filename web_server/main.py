"""FastAPI entrypoint for the self-hosted EasyColab Web Platform."""
from __future__ import annotations

import secrets
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from web_server.auth import WebAuthManager
from web_server.bridge_manager import BridgeManager
from web_server.config import (
    REPO_ROOT,
    SettingsStore,
    get_bind_host,
    get_bind_port,
    get_version,
    get_web_dist_dir,
)
from web_server.media_manager import MediaManager
from web_server.vm_proxy import VMProxyService, fetch_hf_model_detail, fetch_hf_trending


class WebLoginRequest(BaseModel):
    password: str


class OAuthCodeRequest(BaseModel):
    code: str


class WakeRequest(BaseModel):
    gpu: str = "G4"


class AdminPasswordRequest(BaseModel):
    url: Optional[str] = None
    password: str = ""


class SaveVMMediaRequest(BaseModel):
    vm_path: str
    filename: str
    elapsed_seconds: Optional[float] = None


class PullComfyMediaRequest(BaseModel):
    rel_path: str
    filename: str


def create_app(
    settings_path: Optional[Path] = None,
    media_dir: Optional[Path] = None,
    secret_path: Optional[Path] = None,
    web_password_override: Optional[str] = None,
    bridge_cmd_override: Optional[List[str]] = None,
    app_py_path: Optional[Path] = None,
    web_dist_dir: Optional[Path] = None,
) -> FastAPI:
    settings = SettingsStore(path=settings_path)
    auth = WebAuthManager(secret_path=secret_path, password_override=web_password_override)
    bridge = BridgeManager(
        settings=settings,
        bridge_cmd_override=bridge_cmd_override,
        app_py_path=app_py_path,
    )
    vm_proxy = VMProxyService(settings=settings)
    media = MediaManager(settings=settings, media_dir=media_dir)
    dist_dir = web_dist_dir or get_web_dist_dir()

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        yield
        bridge.shutdown()

    app = FastAPI(title="EasyColab Web Studio", version=get_version(), lifespan=lifespan)

    @app.middleware("http")
    async def web_auth_gate(request: Request, call_next):
        path = request.url.path
        if path.startswith("/api/") and not path.startswith("/api/web_auth/") and path != "/api/health":
            if not auth.is_request_authenticated(request):
                return JSONResponse(status_code=401, content={"detail": "Web login required", "auth_required": True})
        return await call_next(request)

    # ── Health & Web Login Gate ─────────────────────────────────────────────

    @app.get("/api/health")
    def api_health():
        return {"ok": True, "version": get_version()}

    @app.get("/api/web_auth/status")
    def api_web_auth_status(request: Request):
        return auth.status_dict(request)

    @app.post("/api/web_auth/login")
    def api_web_auth_login(req: WebLoginRequest, request: Request, response: Response):
        client_ip = request.client.host if request.client else "unknown"
        if auth.is_rate_limited(client_ip):
            raise HTTPException(status_code=429, detail="Too many failed login attempts. Try again later.")
        if not auth.verify_password(req.password, client_ip):
            raise HTTPException(status_code=401, detail="Invalid password")
        auth.set_session_cookie(response, request)
        return {"ok": True, "authenticated": True}

    @app.post("/api/web_auth/logout")
    def api_web_auth_logout(response: Response):
        auth.clear_session_cookie(response)
        return {"ok": True, "authenticated": False}

    # ── Settings & Admin Password Management ────────────────────────────────

    @app.get("/api/settings")
    def api_get_settings():
        return settings.export_public()

    @app.put("/api/settings")
    def api_update_settings(patch: Dict[str, Any]):
        return settings.update_public(patch)

    @app.post("/api/settings/regenerate-api-key")
    def api_regenerate_api_key():
        new_key = "sk-colab-" + secrets.token_hex(10)
        return settings.update_public({"apiAccessKey": new_key})

    @app.post("/api/settings/admin-password")
    def api_set_admin_password(req: AdminPasswordRequest):
        target = req.url if req.url is not None else settings.get_server_url()
        if not target:
            raise HTTPException(status_code=400, detail="Server URL is required before saving management password")
        settings.set_admin_password(target, req.password)
        return settings.export_public()

    @app.post("/api/settings/admin-password/reveal")
    def api_reveal_admin_password():
        url = settings.get_server_url()
        pw = settings.get_admin_password(url)
        return {"url": url, "username": "easycolab", "password": pw, "has_password": bool(pw)}

    # ── Google Colab Headless Bridge Control Plane ──────────────────────────

    @app.get("/api/bridge/auth/status")
    async def api_bridge_auth_status():
        return await bridge.auth_status()

    @app.post("/api/bridge/auth/url")
    async def api_bridge_auth_url():
        return await bridge.auth_url()

    @app.post("/api/bridge/auth/code")
    async def api_bridge_auth_code(req: OAuthCodeRequest):
        return await bridge.auth_code(req.code)

    @app.post("/api/bridge/auth/logout")
    async def api_bridge_auth_logout():
        return await bridge.auth_logout()

    @app.post("/api/bridge/wake")
    def api_bridge_wake(req: WakeRequest):
        return bridge.start_wake(req.gpu)

    @app.get("/api/bridge/wake/state")
    def api_bridge_wake_state():
        return bridge.get_wake_state()

    @app.get("/api/bridge/wake/stream")
    async def api_bridge_wake_stream():
        return StreamingResponse(
            bridge.subscribe_wake_stream(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )

    @app.post("/api/bridge/keepalive")
    async def api_bridge_keepalive():
        return await bridge.keepalive_once()

    @app.post("/api/bridge/stop_all")
    async def api_bridge_stop_all():
        return await bridge.stop_all(remote_disconnect_fn=vm_proxy.notify_remote_disconnect)

    # ── Hardened Cloud VM Proxy & HuggingFace Discovery ─────────────────────

    @app.get("/api/hf/trending")
    async def api_hf_trending(
        category: str = Query("all"),
        search_query: str = Query(""),
        force_refresh: bool = Query(False),
    ):
        return await fetch_hf_trending(
            settings=settings,
            category=category,
            search_query=search_query,
            force_refresh=force_refresh,
        )

    @app.get("/api/hf/detail")
    async def api_hf_detail(repo_id: str = Query(...)):
        return await fetch_hf_model_detail(settings=settings, repo_id=repo_id)

    @app.api_route("/api/vm/{path:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH"])
    async def api_vm_proxy(path: str, request: Request):
        return await vm_proxy.proxy(request, path)

    # ── Local Media Gallery & Notebook Download ─────────────────────────────

    @app.get("/api/local/media")
    def api_list_local_media():
        return {"media_dir": str(media.media_dir), "items": media.list_media()}

    @app.get("/api/local/media/{filename}")
    def api_get_local_media(filename: str, download: bool = Query(False)):
        return media.get_media_response(filename, download=download)

    @app.delete("/api/local/media/{filename}")
    def api_delete_local_media(filename: str):
        return media.delete_media(filename)

    @app.post("/api/local/save_vm_media")
    async def api_save_vm_media(req: SaveVMMediaRequest):
        return await media.save_from_vm(
            vm_path=req.vm_path,
            filename=req.filename,
            elapsed_seconds=req.elapsed_seconds,
        )

    @app.post("/api/local/pull_comfy_media")
    async def api_pull_comfy_media(req: PullComfyMediaRequest):
        return await media.pull_comfy_media(rel_path=req.rel_path, filename=req.filename)

    @app.get("/api/local/notebook")
    def api_download_notebook():
        nb_path = REPO_ROOT / "EasyColab_Server.ipynb"
        if not nb_path.exists():
            raise HTTPException(status_code=404, detail="EasyColab_Server.ipynb not found")
        return FileResponse(
            path=str(nb_path),
            media_type="application/x-ipynb+json",
            filename="EasyColab_Server.ipynb",
        )

    # ── Static React SPA Hosting ────────────────────────────────────────────

    assets_dir = dist_dir / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="web_assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        index_html = dist_dir / "index.html"
        if not index_html.is_file():
            return JSONResponse(
                status_code=503,
                content={
                    "detail": "Web frontend build not found. Run `npm run build` in web_app/ or start via Docker / run_web.sh.",
                },
            )
        dist_root = dist_dir.resolve()
        candidate = (dist_root / full_path).resolve()
        if full_path and candidate.is_file() and candidate.is_relative_to(dist_root):
            return FileResponse(str(candidate))
        return FileResponse(str(index_html))

    return app


app = create_app()


def main() -> None:
    import uvicorn

    host = get_bind_host()
    port = get_bind_port()
    uvicorn.run("web_server.main:app", host=host, port=port, reload=False, log_level="info")


if __name__ == "__main__":
    main()
