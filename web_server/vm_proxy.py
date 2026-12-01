"""Hardened HTTPS reverse proxy to Colab VM + offline HuggingFace trending/detail helper."""
from __future__ import annotations

import base64
import re
import urllib.parse
from typing import Any, Dict, List, Optional, Tuple

import httpx
from fastapi import HTTPException, Request
from fastapi.responses import StreamingResponse

from web_server.config import SettingsStore, normalize_server_url

INFERENCE_PATHS = {
    "/models",
    "/chat/completions",
    "/images/generations",
    "/messages/count_tokens",
    "/messages",
    "/v1/models",
    "/v1/chat/completions",
    "/v1/images/generations",
    "/v1/messages/count_tokens",
    "/v1/messages",
    "/v1/v1/messages/count_tokens",
    "/v1/v1/messages",
}

HOP_BY_HOP_HEADERS = {
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailers",
    "transfer-encoding",
    "upgrade",
    "host",
    "cookie",
    "origin",
    "referer",
}

PASSTHROUGH_RESPONSE_HEADERS = {
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges",
    "content-disposition",
    "cache-control",
    "etag",
    "last-modified",
}


def validate_https_origin(url: str) -> Tuple[Tuple[str, int], str]:
    """Mirror desktop _AdminSession: require HTTPS origin without embedded credentials."""
    cleaned = normalize_server_url(url)
    parsed = urllib.parse.urlsplit(cleaned)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username is not None or parsed.password is not None:
        raise ValueError("Management requests require a clean HTTPS origin (https://...)")
    port = 443 if parsed.port is None else parsed.port
    return (parsed.hostname.lower(), port), cleaned


def build_basic_auth_header(password: str) -> str:
    token = base64.b64encode(f"easycolab:{password}".encode("utf-8")).decode("ascii")
    return f"Basic {token}"


async def send_hardened_request(
    client: httpx.AsyncClient,
    method: str,
    base_url: str,
    rel_path: str,
    headers: Dict[str, str],
    content: Optional[bytes] = None,
    params: Optional[Dict[str, Any]] = None,
    stream: bool = False,
) -> httpx.Response:
    """Send request strictly constrained to base_url's HTTPS origin (blocks cross-origin redirects)."""
    origin, clean_base = validate_https_origin(base_url)
    norm_path = rel_path if rel_path.startswith("/") else f"/{rel_path}"
    target_url = f"{clean_base}{norm_path}"

    # Verify target URL stays on exact HTTPS origin (guards against //evil.com path tricks)
    target_origin, _ = validate_https_origin(target_url)
    if target_origin != origin:
        raise HTTPException(status_code=400, detail="Target path escaped connected HTTPS origin")

    current_url = target_url
    current_params = params
    for _ in range(4):
        req = client.build_request(
            method=method,
            url=current_url,
            headers=headers,
            content=content,
            params=current_params,
        )
        resp = await client.send(req, stream=stream, follow_redirects=False)
        if resp.status_code in (301, 302, 303, 307, 308) and resp.headers.get("location"):
            next_url = urllib.parse.urljoin(current_url, resp.headers["location"])
            await resp.aclose()
            try:
                next_origin, _ = validate_https_origin(next_url)
            except ValueError as exc:
                raise HTTPException(status_code=502, detail=f"Blocked unsafe redirect: {exc}") from exc
            if next_origin != origin:
                raise HTTPException(status_code=502, detail="Blocked cross-origin redirect from cloud server")
            current_url = next_url
            current_params = None
            continue
        return resp
    raise HTTPException(status_code=502, detail="Too many redirects from cloud server")


class VMProxyService:
    """Forwards same-origin Web Studio calls to the connected Colab HTTPS tunnel."""

    def __init__(self, settings: SettingsStore) -> None:
        self._settings = settings

    def _resolve_target(self) -> Tuple[str, str]:
        base_url = self._settings.get_server_url()
        if not base_url:
            raise HTTPException(status_code=400, detail="Colab server URL is not configured")
        try:
            _, clean_base = validate_https_origin(base_url)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        password = self._settings.get_admin_password(clean_base)
        return clean_base, password

    async def proxy(self, request: Request, path: str) -> StreamingResponse:
        clean_base, password = self._resolve_target()
        norm_path = "/" + path.lstrip("/")
        is_inference = norm_path in INFERENCE_PATHS

        if not is_inference and not password:
            raise HTTPException(
                status_code=401,
                detail="Management password not configured. Enter the management password or use Wake & Deploy.",
            )

        out_headers: Dict[str, str] = {}
        for k, v in request.headers.items():
            kl = k.lower()
            if kl in HOP_BY_HOP_HEADERS or kl.startswith("sec-fetch-") or kl == "content-length":
                continue
            if kl == "authorization" and not is_inference:
                continue
            out_headers[k] = v

        if is_inference:
            if "authorization" not in {k.lower() for k in out_headers} and "x-api-key" not in {
                k.lower() for k in out_headers
            }:
                api_key = str(self._settings.get("apiAccessKey", "") or "").strip()
                if api_key:
                    out_headers["Authorization"] = f"Bearer {api_key}"
        else:
            out_headers["Authorization"] = build_basic_auth_header(password)

        body = await request.body()
        query_str = request.url.query
        rel_with_query = f"{norm_path}?{query_str}" if query_str else norm_path

        timeout = httpx.Timeout(connect=15.0, read=600.0, write=120.0, pool=15.0)
        client = httpx.AsyncClient(timeout=timeout, trust_env=True)
        try:
            upstream = await send_hardened_request(
                client=client,
                method=request.method,
                base_url=clean_base,
                rel_path=rel_with_query,
                headers=out_headers,
                content=body if body else None,
                stream=True,
            )
        except HTTPException:
            await client.aclose()
            raise
        except httpx.TimeoutException as exc:
            await client.aclose()
            raise HTTPException(status_code=504, detail=f"Colab server timed out: {exc}") from exc
        except httpx.HTTPError as exc:
            await client.aclose()
            raise HTTPException(status_code=502, detail=f"Cannot reach Colab server: {exc}") from exc

        resp_headers = {
            k: v for k, v in upstream.headers.items() if k.lower() in PASSTHROUGH_RESPONSE_HEADERS
        }

        async def _iter_body():
            try:
                async for chunk in upstream.aiter_bytes():
                    yield chunk
            finally:
                await upstream.aclose()
                await client.aclose()

        return StreamingResponse(
            _iter_body(),
            status_code=upstream.status_code,
            headers=resp_headers,
        )

    async def notify_remote_disconnect(self) -> None:
        base_url = self._settings.get_server_url()
        password = self._settings.get_admin_password(base_url)
        if not base_url or not password:
            return
        try:
            _, clean_base = validate_https_origin(base_url)
            async with httpx.AsyncClient(timeout=8.0, trust_env=True) as client:
                resp = await send_hardened_request(
                    client=client,
                    method="POST",
                    base_url=clean_base,
                    rel_path="/minimax_api/disconnect",
                    headers={
                        "Authorization": build_basic_auth_header(password),
                        "Content-Type": "application/json",
                    },
                    content=b"{}",
                    stream=False,
                )
                await resp.aclose()
        except Exception:
            pass


# ── Offline HuggingFace Trending & Detail Discovery (matches desktop UX) ────

_UNSUPPORTED_HF_PIPELINE_TAGS = {
    "image-to-3d", "text-to-3d", "image-segmentation", "object-detection",
    "depth-estimation", "mask-generation", "keypoint-detection", "robotics",
    "reinforcement-learning", "tabular-classification", "tabular-regression",
    "time-series-forecasting", "audio-classification", "automatic-speech-recognition",
    "text-to-speech", "audio-to-audio", "feature-extraction", "sentence-similarity",
    "token-classification", "text-classification", "zero-shot-image-classification",
    "zero-shot-classification", "fill-mask", "question-answering",
    "table-question-answering", "video-classification",
}

_SUPPORTED_TRENDING_PIPELINE_TAGS = {
    "text-generation", "image-text-to-text", "visual-question-answering",
    "any-to-any", "text-to-image", "image-to-image", "text-to-video", "image-to-video",
}


def analyze_hf_model_sizing(item: Dict[str, Any], is_gguf: bool) -> Dict[str, Any]:
    rid = str(item.get("id") or item.get("modelId") or "")
    ptag = str(item.get("pipeline_tag") or "").strip().lower()
    st = item.get("safetensors") if isinstance(item.get("safetensors"), dict) else {}
    gg = item.get("gguf") if isinstance(item.get("gguf"), dict) else {}
    total_params = int(st.get("total") or gg.get("total") or 0)
    if total_params <= 0:
        m = re.search(r"(?:^|[-_/])(\d+(?:\.\d+)?)\s*([bBmMtT])(?:[-_/\b]|$)", rid)
        if m:
            val = float(m.group(1))
            unit = m.group(2).upper()
            total_params = int(val * (1e12 if unit == "T" else (1e9 if unit == "B" else 1e6)))

    if total_params >= 1e12:
        param_label = f"{total_params / 1e12:.1f}T"
    elif total_params >= 1e9:
        b = total_params / 1e9
        param_label = f"{b:.0f}B" if b >= 20 else f"{b:.1f}B".replace(".0B", "B")
    elif total_params >= 1e6:
        param_label = f"{total_params / 1e6:.0f}M"
    else:
        param_label = ""

    params_b = total_params / 1e9 if total_params > 0 else 0.0
    if is_gguf:
        est_vram_gb = round(params_b * 0.62 + 1.2, 1) if params_b > 0 else 0.0
    else:
        pmap = st.get("parameters") if isinstance(st.get("parameters"), dict) else {}
        if pmap:
            bytes_total = 0.0
            for dtype, cnt in pmap.items():
                dt = str(dtype).upper()
                c = float(cnt or 0)
                mult = 4.0 if "32" in dt else (2.0 if "16" in dt else (1.0 if "8" in dt else (0.55 if "4" in dt else 2.0)))
                bytes_total += c * mult
            est_vram_gb = round((bytes_total / 1e9) * 1.12 + 1.2, 1)
        elif params_b > 0:
            est_vram_gb = round(params_b * 2.1 + 1.2, 1)
        else:
            est_vram_gb = 0.0

    vram_disp = max(1, int(round(est_vram_gb)))
    if not is_gguf and ptag in _UNSUPPORTED_HF_PIPELINE_TAGS:
        status, zh, en = "too_large", f"非内置管线 ({ptag} · 需专用SDK)", f"Custom Pipeline ({ptag})"
    elif est_vram_gb <= 0:
        status, zh, en = "unknown", "显存待探测", "VRAM TBD"
    elif est_vram_gb <= 14.2:
        status, zh, en = "great", f"适合 · T4(15G)可跑 (~{vram_disp}G)", f"Fit: T4 15G (~{vram_disp}G)"
    elif est_vram_gb <= 22.5:
        status, zh, en = "good", f"适合 · 需L4(24G) (~{vram_disp}G)", f"Fit: L4 24G (~{vram_disp}G)"
    elif est_vram_gb <= 39.0:
        status, zh, en = "a100", f"可部署 · 需A100(40G) (~{vram_disp}G)", f"Fit: A100 40G (~{vram_disp}G)"
    elif est_vram_gb <= 78.0:
        status, zh, en = "heavy", f"需A100(80G) (~{vram_disp}G)", f"Needs A100 80G (~{vram_disp}G)"
    elif is_gguf and params_b <= 240:
        status, zh, en = "heavy", f"需A100(80G)+CPU卸载 (~{vram_disp}G)", f"A100 80G + Offload (~{vram_disp}G)"
    else:
        status, zh, en = "too_large", f"超单卡上限 (~{vram_disp}G · 建议搜GGUF)", f"Too Large (~{vram_disp}G · Try GGUF)"

    return {
        "param_count": total_params,
        "param_label": param_label,
        "est_vram_gb": est_vram_gb,
        "deploy_status": status,
        "deploy_label_zh": zh,
        "deploy_label_en": en,
    }


async def fetch_hf_trending(
    settings: SettingsStore,
    category: str = "all",
    search_query: str = "",
    force_refresh: bool = False,
) -> Dict[str, Any]:
    cat = (category or "all").strip().lower()
    sq = (search_query or "").strip()
    tok = str(settings.get("hfToken", "") or "").strip()

    # 1. Prefer connected Colab VM endpoint if configured
    base_url = settings.get_server_url()
    admin_pw = settings.get_admin_password(base_url)
    if base_url and admin_pw:
        try:
            _, clean_base = validate_https_origin(base_url)
            async with httpx.AsyncClient(timeout=12.0, trust_env=True) as client:
                r = await send_hardened_request(
                    client,
                    "GET",
                    clean_base,
                    "/minimax_api/hf_trending",
                    headers={"Authorization": build_basic_auth_header(admin_pw)},
                    params={
                        "category": cat,
                        "limit": 14,
                        "hf_token": tok,
                        "force_refresh": "true" if force_refresh else "false",
                        "search_query": sq,
                    },
                )
                if r.status_code == 200:
                    data = r.json()
                    if isinstance(data.get("models"), list) and data["models"]:
                        return {"ok": True, "models": data["models"]}
        except Exception:
            pass

    # 2. Direct fallback to HuggingFace API / mirror
    expand_qs = (
        "&expand[]=safetensors&expand[]=gguf&expand[]=likes"
        "&expand[]=downloads&expand[]=pipeline_tag&expand[]=tags&expand[]=gated"
    )
    search_qs = f"&search={urllib.parse.quote(sq)}" if sq else ""
    if cat == "gguf":
        qpaths = [f"/api/models?sort=trendingScore&direction=-1&filter=gguf&limit=20{search_qs}{expand_qs}"]
    elif cat == "llm":
        qpaths = [f"/api/models?sort=trendingScore&direction=-1&pipeline_tag=text-generation&limit=18{search_qs}{expand_qs}"]
        if not sq:
            qpaths.append(f"/api/models?sort=trendingScore&direction=-1&pipeline_tag=image-text-to-text&limit=10{expand_qs}")
    elif cat == "image_video":
        qpaths = [
            f"/api/models?sort=trendingScore&direction=-1&pipeline_tag=text-to-image&limit=12{search_qs}{expand_qs}",
            f"/api/models?sort=trendingScore&direction=-1&pipeline_tag=image-to-video&limit=10{search_qs}{expand_qs}",
        ]
    else:
        qpaths = [f"/api/models?sort=trendingScore&direction=-1&limit=22{search_qs}{expand_qs}"]

    headers = {"User-Agent": "EasyColab-Web/1.1", "Accept": "application/json"}
    if tok:
        headers["Authorization"] = f"Bearer {tok}"

    results: List[Dict[str, Any]] = []
    seen = set()
    async with httpx.AsyncClient(timeout=10.0, trust_env=True, follow_redirects=True) as client:
        for qpath in qpaths:
            raw_arr = None
            for host in ("https://huggingface.co", "https://hf-mirror.com"):
                try:
                    resp = await client.get(f"{host}{qpath}", headers=headers)
                    if resp.status_code == 200 and isinstance(resp.json(), list):
                        raw_arr = resp.json()
                        break
                except Exception:
                    continue
            if not raw_arr:
                continue
            for item in raw_arr:
                if not isinstance(item, dict):
                    continue
                rid = str(item.get("id") or item.get("modelId") or "").strip()
                if "/" not in rid or rid in seen:
                    continue
                seen.add(rid)
                rid_low = rid.lower()
                ptag = str(item.get("pipeline_tag") or "").strip().lower()
                tags = [str(t).lower() for t in (item.get("tags") or []) if isinstance(t, str)]
                is_gguf = ("gguf" in rid_low) or ("gguf" in tags)
                gated_raw = item.get("gated")
                is_gated = bool(gated_raw) and str(gated_raw).lower() not in ("false", "0", "none")
                if not sq and cat == "all" and not is_gguf:
                    if ptag in _UNSUPPORTED_HF_PIPELINE_TAGS:
                        continue
                    if ptag and ptag not in _SUPPORTED_TRENDING_PIPELINE_TAGS:
                        continue
                    if not ptag and not any(t in tags for t in ("transformers", "diffusers", "text-generation")):
                        continue
                if "video" in ptag or "text-to-video" in tags or "image-to-video" in tags:
                    mod_str = "video_audio"
                elif "text-to-image" in ptag or "image-to-image" in ptag or ("diffusers" in tags and not is_gguf):
                    mod_str = "image"
                else:
                    mod_str = "llm_vlm"
                sizing = analyze_hf_model_sizing(item, is_gguf)
                results.append(
                    {
                        "repo_id": rid,
                        "name": rid.split("/")[-1],
                        "pipeline_tag": ptag or ("gguf" if is_gguf else "text-generation"),
                        "modality": mod_str,
                        "is_gguf": is_gguf,
                        "is_gated": is_gated,
                        "suggested_pattern": "*Q4_K_M*.gguf" if is_gguf else "",
                        "likes": int(item.get("likes") or 0),
                        "downloads": int(item.get("downloads") or 0),
                        **sizing,
                    }
                )
                if len(results) >= 14:
                    break
            if len(results) >= 14:
                break
    return {"ok": True, "models": results}


async def fetch_hf_model_detail(settings: SettingsStore, repo_id: str) -> Dict[str, Any]:
    raw_repo = (repo_id or "").strip()
    for prefix in (
        "https://huggingface.co/",
        "http://huggingface.co/",
        "https://hf.co/",
        "http://hf.co/",
        "huggingface.co/",
        "hf.co/",
    ):
        if raw_repo.lower().startswith(prefix):
            raw_repo = raw_repo[len(prefix) :]
            break
    parts = [p for p in raw_repo.strip("/").split("/") if p]
    if len(parts) < 2:
        return {"ok": False, "error": "Invalid Repo ID"}
    clean_id = f"{parts[0]}/{parts[1]}"
    tok = str(settings.get("hfToken", "") or "").strip()

    base_url = settings.get_server_url()
    admin_pw = settings.get_admin_password(base_url)
    if base_url and admin_pw:
        try:
            _, clean_base = validate_https_origin(base_url)
            async with httpx.AsyncClient(timeout=14.0, trust_env=True) as client:
                r = await send_hardened_request(
                    client,
                    "GET",
                    clean_base,
                    "/minimax_api/hf_model_detail",
                    headers={"Authorization": build_basic_auth_header(admin_pw)},
                    params={"repo_id": clean_id, "hf_token": tok},
                )
                if r.status_code == 200:
                    data = r.json()
                    if isinstance(data, dict) and data.get("ok"):
                        return data
        except Exception:
            pass

    headers = {"User-Agent": "EasyColab-Web/1.1", "Accept": "application/json"}
    if tok:
        headers["Authorization"] = f"Bearer {tok}"

    meta = None
    async with httpx.AsyncClient(timeout=12.0, trust_env=True, follow_redirects=True) as client:
        for host in ("https://huggingface.co", "https://hf-mirror.com"):
            try:
                resp = await client.get(f"{host}/api/models/{clean_id}?blobs=true", headers=headers)
                if resp.status_code == 200 and isinstance(resp.json(), dict):
                    meta = resp.json()
                    break
            except Exception:
                continue

        if not meta:
            return {"ok": False, "repo_id": clean_id, "error": "Model metadata not found"}

        rid = str(meta.get("id") or meta.get("modelId") or clean_id).strip()
        rid_low = rid.lower()
        ptag = str(meta.get("pipeline_tag") or "").strip().lower()
        tags = [str(t) for t in (meta.get("tags") or []) if isinstance(t, str)]
        tags_low = [t.lower() for t in tags]
        is_gguf = ("gguf" in rid_low) or ("gguf" in tags_low) or bool(meta.get("gguf"))
        gated_raw = meta.get("gated")
        is_gated = bool(gated_raw) and str(gated_raw).lower() not in ("false", "0", "none")

        if "video" in ptag or "text-to-video" in tags_low or "image-to-video" in tags_low:
            mod_str = "video_audio"
        elif "text-to-image" in ptag or "image-to-image" in ptag or ("diffusers" in tags_low and not is_gguf):
            mod_str = "image"
        else:
            mod_str = "llm_vlm"

        sizing = analyze_hf_model_sizing(meta, is_gguf)
        card_data = meta.get("cardData") if isinstance(meta.get("cardData"), dict) else {}
        config_data = meta.get("config") if isinstance(meta.get("config"), dict) else {}
        gguf_data = meta.get("gguf") if isinstance(meta.get("gguf"), dict) else {}

        lic = card_data.get("license") or ""
        if isinstance(lic, list):
            lic = ", ".join(str(x) for x in lic)
        lic = str(lic).strip() or "Unspecified"

        base_model = card_data.get("base_model") or ""
        if isinstance(base_model, list):
            base_model = ", ".join(str(x) for x in base_model[:2])
        base_model = str(base_model).strip()

        archs = config_data.get("architectures")
        arch_str = (
            str(archs[0])
            if isinstance(archs, list) and archs
            else str(gguf_data.get("architecture") or config_data.get("model_type") or "")
        )
        ctx_len = int(gguf_data.get("context_length") or 0)
        used_storage_gb = round(float(meta.get("usedStorage") or 0.0) / (1024.0**3), 2)

        weight_files = []
        for sib in meta.get("siblings") or []:
            if not isinstance(sib, dict):
                continue
            fname = str(sib.get("rfilename") or "").strip()
            if not fname.lower().endswith((".gguf", ".safetensors", ".bin", ".pth")):
                continue
            lfs = sib.get("lfs") if isinstance(sib.get("lfs"), dict) else {}
            f_bytes = float(sib.get("size") or lfs.get("size") or 0.0)
            size_gb = round(f_bytes / (1024.0**3), 2) if f_bytes > 0 else 0.0
            vram_need = round(size_gb * 1.12 + 1.0, 1) if size_gb > 0 else 0.0
            if vram_need <= 0:
                f_status, f_zh, f_en = "unknown", "体积未知", "Size TBD"
            elif vram_need <= 14.5:
                f_status, f_zh, f_en = "great", "T4(15G)可跑", "T4 15G Ready"
            elif vram_need <= 22.5:
                f_status, f_zh, f_en = "good", "L4(24G)可跑", "L4 24G Ready"
            elif vram_need <= 39.0:
                f_status, f_zh, f_en = "a100", "需A100(40G)", "A100 40G"
            elif vram_need <= 78.0:
                f_status, f_zh, f_en = "heavy", "需A100(80G)", "A100 80G"
            else:
                f_status, f_zh, f_en = "too_large", "超单卡显存", ">80G VRAM"
            weight_files.append(
                {
                    "filename": fname,
                    "size_gb": size_gb,
                    "fit_status": f_status,
                    "fit_zh": f_zh,
                    "fit_en": f_en,
                }
            )
            if len(weight_files) >= 36:
                break

        readme_excerpt = ""
        for host in ("https://huggingface.co", "https://hf-mirror.com"):
            try:
                r_resp = await client.get(f"{host}/{rid}/raw/main/README.md", headers=headers, timeout=6.0)
                if r_resp.status_code == 200:
                    raw_md = r_resp.text[:32768]
                    if raw_md.startswith("---"):
                        end_idx = raw_md.find("\n---", 3)
                        if end_idx != -1:
                            raw_md = raw_md[end_idx + 4 :]
                    raw_md = re.sub(r"<!--[\s\S]*?-->", "", raw_md)
                    raw_md = re.sub(r"<img[^>]*>", "", raw_md, flags=re.IGNORECASE)
                    raw_md = re.sub(r"<[^>]+>", "", raw_md)
                    raw_md = re.sub(r"!\[[^\]]*\]\([^\)]*\)", "", raw_md)
                    clean_lines = [
                        ln.strip()
                        for ln in raw_md.splitlines()
                        if ln.strip() and not ln.strip().startswith(("```", "|---", "| ---"))
                    ]
                    readme_excerpt = "\n".join(clean_lines)[:1400].strip()
                    if readme_excerpt:
                        break
            except Exception:
                continue

        return {
            "ok": True,
            "repo_id": rid,
            "name": rid.split("/")[-1],
            "author": str(meta.get("author") or rid.split("/")[0]),
            "pipeline_tag": ptag or ("gguf" if is_gguf else "text-generation"),
            "modality": mod_str,
            "is_gguf": is_gguf,
            "is_gated": is_gated,
            "license": lic,
            "base_model": base_model,
            "architecture": arch_str,
            "context_length": ctx_len,
            "likes": int(meta.get("likes") or 0),
            "downloads": int(meta.get("downloads") or 0),
            "last_modified": str(meta.get("lastModified") or "")[:10],
            "used_storage_gb": used_storage_gb,
            **sizing,
            "weight_files": weight_files,
            "readme_excerpt": readme_excerpt,
        }
