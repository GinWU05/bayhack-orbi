"""
FastAPI backend for Orbit — Orbi (MOSS Live 1.1 full-duplex voice agent).

Responsibilities:
1. Keep MOSS_API_KEY strictly on the server (loaded from repository root .env).
2. Load the `socratic-career-midwife` skill bundle server-side and inject it into
   MOSS Live via `session.update` — never exposing skill internals to clients.
3. Provide a full-duplex WebSocket bridge (`/ws/moss-live`) between the Orbi web app
   and `wss://api.mosi.cn/v1/realtime?model=moss-live-1.1`, supporting:
   - Session attach & reconnect/resume (`session_id`)
   - Voice switching (`change_voice`) and output speed/volume (`media.output.configure`)
   - Continuous 16 kHz mono PCM S16LE uplink & 48 kHz mono PCM S16LE downlink
   - Synchronized transcript, voice state, interruption, and playback receipt events
   - Graceful `session.close` -> `session.closed` usage receipt handoff (up to 5s wait)
4. Serve the Orbi frontend from the repository root over HTTP so browser microphone
   capture and WebSocket streaming work out of the box on localhost.
"""

from __future__ import annotations

import asyncio
import inspect
import json
import logging
import os
import re
import sys
import time
from pathlib import Path
from typing import Any
from urllib.parse import urlencode

import websockets
from dotenv import dotenv_values, load_dotenv
from fastapi import FastAPI, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from websockets.exceptions import ConnectionClosed, InvalidStatus, InvalidURI

BACKEND_DIR = Path(__file__).resolve().parent
REPO_ROOT = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from agent_core import detect_emotion
from agent_routes import create_agent_router, schedule_background_extraction
from eigenflux_routes import create_eigenflux_router
from job_intel_routes import create_job_intel_router
from llm_client import DeepSeekClient
from skill_loader import (
    inspect_moss_prompt_dir,
    inspect_skill_dir,
    load_moss_interview_prompt,
)
from store import OrbiStore


def _load_env_files() -> None:
    """Load environment variables from the single repository root .env file."""
    load_dotenv(REPO_ROOT / ".env", override=False)


_load_env_files()

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("orbi.moss_live")

# --- Configuration ---
MOSS_REALTIME_URL = os.getenv("MOSS_REALTIME_URL", "wss://api.mosi.cn/v1/realtime").strip()
MOSS_MODEL = os.getenv("MOSS_MODEL", "moss-live-1.1").strip()
DEFAULT_VOICE_ID = os.getenv("MOSS_VOICE_ID", "6c3152b1-1d4f-4e49-ade3-09f447712fec").strip()
SKILL_DIR_RAW = os.getenv("SKILL_DIR", "socratic-career-midwife").strip()
MOSS_PROMPT_DIR_RAW = os.getenv("MOSS_PROMPT_DIR", "backend/prompts/01_第一阶段_问卷").strip()
DB_PATH_RAW = os.getenv("ORBI_DB_PATH", "backend/data/orbi_agent.db").strip()
ALLOWED_ORIGINS_RAW = os.getenv("ALLOWED_ORIGINS", "*").strip()
ALLOWED_ORIGINS = [o.strip() for o in ALLOWED_ORIGINS_RAW.split(",") if o.strip()] or ["*"]

# MOSS Live protocol timeouts
GRACEFUL_CLOSE_TIMEOUT_S = 5.0
HANDSHAKE_STEP_TIMEOUT_S = 15.0

# Multi-key rotation & failover settings
KEY_COOLDOWN_429_S = 30.0
KEY_COOLDOWN_AUTH_S = 300.0
MAX_SESSION_KEY_CACHE = 500

_key_rr_index = 0
_key_cooldown_until: dict[str, float] = {}
_session_key_map: dict[str, str] = {}

PRESET_VOICES = [
    {
        "id": "6c3152b1-1d4f-4e49-ade3-09f447712fec",
        "name": "暖暖（女声）",
        "tag": "温暖亲切 · 推荐",
    },
    {
        "id": "6cc93520-3207-4f7a-bca9-2d560b9c306b",
        "name": "沐沐（男声）",
        "tag": "自然沉稳",
    },
]

SCENARIO_PRESETS = [
    {"id": "normal", "name": "日常对话（默认）", "desc": "自然接话节奏，适合一对一语音聊天"},
    {"id": "eager", "name": "积极接话", "desc": "停顿更短，互动更紧凑"},
    {"id": "cautious", "name": "谨慎接话", "desc": "适合有环境噪声或需要多思考的场景"},
]

# Client actions permitted to be forwarded directly to MOSS Live.
# `session.update` and `attach_session` are intentionally excluded so clients
# cannot override or inspect the server-side socratic-career-midwife skill.
ALLOWED_CLIENT_ACTIONS = {
    "mic_state",
    "playback.chunk.completed",
    "playback.completed",
    "playback.stopped",
    "change_voice",
    "media.output.configure",
    "response.create",
    "response.cancel",
    "conversation.item.create",
    "client_context.update",
    "ping",
    "session.close",
}

app = FastAPI(title="Orbit Orbi — MOSS Live API Service", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


def _resolve_db_path() -> Path:
    path = Path(DB_PATH_RAW)
    if not path.is_absolute():
        path = (REPO_ROOT / path).resolve()
    return path


store = OrbiStore(_resolve_db_path())
deepseek_client = DeepSeekClient()


def _parse_key_list(raw: str | None) -> list[str]:
    if not raw:
        return []
    keys: list[str] = []
    for part in re.split(r"[\s,;]+", raw.strip()):
        key = part.strip()
        if key and key != "your_moss_api_key_here" and key not in keys:
            keys.append(key)
    return keys


def _get_api_keys() -> list[str]:
    env_path = REPO_ROOT / ".env"
    file_vals = dotenv_values(env_path) if env_path.is_file() else {}
    raw_single = file_vals.get("MOSS_API_KEY") if "MOSS_API_KEY" in file_vals else os.getenv("MOSS_API_KEY")
    raw_multi = file_vals.get("MOSS_API_KEYS") if "MOSS_API_KEYS" in file_vals else os.getenv("MOSS_API_KEYS")

    keys: list[str] = []
    for k in _parse_key_list(raw_single) + _parse_key_list(raw_multi):
        if k not in keys:
            keys.append(k)
    return keys


def _mask_key(api_key: str) -> str:
    if len(api_key) >= 14:
        return f"{api_key[:7]}...{api_key[-4:]}"
    return "***"


def _mark_key_cooldown(api_key: str, seconds: float) -> None:
    _key_cooldown_until[api_key] = time.monotonic() + seconds


def _clear_key_cooldown(api_key: str) -> None:
    _key_cooldown_until.pop(api_key, None)


def _remember_session_key(session_id: str, api_key: str) -> None:
    if not session_id or not api_key:
        return
    _session_key_map.pop(session_id, None)
    _session_key_map[session_id] = api_key
    while len(_session_key_map) > MAX_SESSION_KEY_CACHE:
        oldest = next(iter(_session_key_map))
        _session_key_map.pop(oldest, None)


def _select_candidate_keys(api_keys: list[str], preferred_key: str | None = None) -> list[str]:
    global _key_rr_index
    if not api_keys:
        return []

    count = len(api_keys)
    start = _key_rr_index % count
    _key_rr_index = (start + 1) % count
    rotated = api_keys[start:] + api_keys[:start]

    now = time.monotonic()
    ready = [k for k in rotated if _key_cooldown_until.get(k, 0.0) <= now]
    cooled = sorted(
        (k for k in rotated if _key_cooldown_until.get(k, 0.0) > now),
        key=lambda k: _key_cooldown_until.get(k, 0.0),
    )
    ordered = ready + cooled

    if preferred_key and preferred_key in ordered:
        ordered.remove(preferred_key)
        ordered.insert(0, preferred_key)
    return ordered


def _resolve_skill_dir() -> Path:
    path = Path(SKILL_DIR_RAW)
    if not path.is_absolute():
        path = (REPO_ROOT / path).resolve()
    return path


def _resolve_moss_prompt_dir() -> Path:
    path = Path(MOSS_PROMPT_DIR_RAW)
    if not path.is_absolute():
        path = (REPO_ROOT / path).resolve()
    return path


def _build_moss_ws_url(user_id: str | None = None) -> str:
    params: dict[str, str] = {"model": MOSS_MODEL}
    if user_id:
        cleaned_uid = re.sub(r"[^A-Za-z0-9._:@-]", "", user_id.strip())[:128]
        if cleaned_uid:
            params["user"] = cleaned_uid
    sep = "&" if "?" in MOSS_REALTIME_URL else "?"
    return f"{MOSS_REALTIME_URL}{sep}{urlencode(params)}"


def _ws_connect_kwargs(api_key: str) -> dict[str, Any]:
    headers = {"Authorization": f"Bearer {api_key}"}
    sig = inspect.signature(websockets.connect)
    header_kw = "additional_headers" if "additional_headers" in sig.parameters else "extra_headers"
    return {
        header_kw: headers,
        "open_timeout": 12,
        "ping_interval": 20,
        "ping_timeout": 20,
        "close_timeout": 8,
        "max_size": None,
    }


async def _send_bridge_event(
    client_ws: WebSocket, action: str, data: dict[str, Any] | None = None
) -> None:
    try:
        await client_ws.send_text(
            json.dumps({"action": action, "data": data or {}}, ensure_ascii=False)
        )
    except Exception:
        pass


async def _wait_for_moss_event(
    moss_ws: Any,
    client_ws: WebSocket,
    expected_actions: set[str],
    timeout_s: float = HANDSHAKE_STEP_TIMEOUT_S,
) -> dict[str, Any]:
    """
    Read JSON frames from MOSS Live during the initial handshake until one of
    `expected_actions` (or `error`) arrives, forwarding informational events to the client.
    """
    loop = asyncio.get_running_loop()
    deadline = loop.time() + timeout_s

    while True:
        remaining = deadline - loop.time()
        if remaining <= 0:
            raise asyncio.TimeoutError(
                f"Timed out waiting for MOSS event: {', '.join(sorted(expected_actions))}"
            )
        packet = await asyncio.wait_for(moss_ws.recv(), timeout=remaining)
        if isinstance(packet, (bytes, bytearray)):
            continue
        try:
            msg = json.loads(packet)
        except json.JSONDecodeError:
            continue

        action = msg.get("action")
        await client_ws.send_text(packet)

        if action in expected_actions or action == "error":
            return msg


# --- HTTP Routes ---


@app.get("/", include_in_schema=False)
@app.get("/index.html", include_in_schema=False)
async def serve_index_page() -> FileResponse:
    page_path = REPO_ROOT / "index.html"
    if not page_path.is_file():
        return JSONResponse({"error": "index.html not found"}, status_code=404)  # type: ignore[return-value]
    return FileResponse(page_path, media_type="text/html; charset=utf-8")


@app.get("/api/health")
async def health_check() -> dict[str, Any]:
    skill_info = inspect_skill_dir(_resolve_skill_dir())
    moss_prompt_info = inspect_moss_prompt_dir(_resolve_moss_prompt_dir())
    api_keys = _get_api_keys()
    return {
        "status": "ok",
        "service": "orbi-moss-live",
        "model": MOSS_MODEL,
        "api_key_configured": bool(api_keys),
        "api_key_count": len(api_keys),
        "llm_configured": deepseek_client.configured,
        "llm_model": deepseek_client.model,
        "db_ready": True,
        "skill_name": skill_info["skill_name"],
        "skill_loaded": bool(skill_info["skill_loaded"] and moss_prompt_info["moss_prompt_loaded"]),
        "skill_files": skill_info["skill_files"],
        "moss_prompt_name": moss_prompt_info["moss_prompt_name"],
        "moss_prompt_loaded": moss_prompt_info["moss_prompt_loaded"],
        "moss_prompt_files": moss_prompt_info["moss_prompt_files"],
        "default_voice_id": DEFAULT_VOICE_ID,
    }


@app.get("/api/config")
async def get_public_config() -> dict[str, Any]:
    skill_info = inspect_skill_dir(_resolve_skill_dir())
    moss_prompt_info = inspect_moss_prompt_dir(_resolve_moss_prompt_dir())
    return {
        "model": MOSS_MODEL,
        "skill_name": skill_info["skill_name"],
        "moss_prompt_name": moss_prompt_info["moss_prompt_name"],
        "default_voice_id": DEFAULT_VOICE_ID,
        "voices": PRESET_VOICES,
        "scenarios": SCENARIO_PRESETS,
        "audio": {
            "input": {"format": "pcm16", "sample_rate": 16000, "channels": 1},
            "output": {"format": "pcm16", "sample_rate": 48000, "channels": 1},
        },
    }


# Mount unified AI Pet Agent API router (chat, profile, consent, memories, game events)
app.include_router(create_agent_router(store, deepseek_client, _resolve_skill_dir))

# Mount user-triggered job intelligence search router (backed by job-intelligence-cn skill)
app.include_router(create_job_intel_router(REPO_ROOT))

# Mount optional EigenFlux broadcast integration router (explicit user confirmation required)
app.include_router(create_eigenflux_router())

# Mount only explicit public frontend asset directories (never exposing backend/, .env, or skill files)
for _public_dir in ("src", "content", "art", "vendor"):
    _full_dir = REPO_ROOT / _public_dir
    if _full_dir.is_dir():
        app.mount(f"/{_public_dir}", StaticFiles(directory=str(_full_dir)), name=_public_dir)


# --- Full-Duplex WebSocket Bridge ---


@app.websocket("/ws/moss-live")
async def moss_live_bridge(
    client_ws: WebSocket,
    session_id: str | None = Query(default=None),
    user_id: str | None = Query(default=None),
    user_name: str | None = Query(default=None),
    user_stage: str | None = Query(default=None),
    user_aim: str | None = Query(default=None),
    scene_context: str | None = Query(default=None),
    mode: str = Query(default="free"),
    voice_id: str | None = Query(default=None),
    scenario: str = Query(default="normal"),
    speed: float | None = Query(default=None),
    volume_db: float | None = Query(default=None),
    time_zone: str | None = Query(default="Asia/Shanghai"),
) -> None:
    await client_ws.accept()

    api_keys = _get_api_keys()
    if not api_keys:
        await _send_bridge_event(
            client_ws,
            "bridge.error",
            {
                "code": "missing_api_key",
                "message": "服务端未配置有效的 MOSS_API_KEY / MOSS_API_KEYS，请在根目录 .env 中填写密钥后重试。",
                "retryable": False,
            },
        )
        await client_ws.close(code=4001, reason="Missing MOSS_API_KEY")
        return

    moss_prompt_dir = _resolve_moss_prompt_dir()
    effective_uid = (user_id or "").strip()
    try:
        loaded_skill = load_moss_interview_prompt(moss_prompt_dir)
        if effective_uid:
            user_snap = store.get_user_snapshot(effective_uid)
            if user_name and not user_snap["user"].get("display_name"):
                store.set_display_name(effective_uid, user_name)
        voice_persona_prompt = loaded_skill.persona_prompt
        voice_instructions = loaded_skill.instructions
    except FileNotFoundError:
        logger.error("Required MOSS prompt files missing in %s", moss_prompt_dir)
        await _send_bridge_event(
            client_ws,
            "bridge.error",
            {
                "code": "missing_skill",
                "message": "服务端未找到 MOSS 第一阶段访谈提示词目录，请检查 MOSS_PROMPT_DIR 配置。",
                "retryable": False,
            },
        )
        await client_ws.close(code=4002, reason="Missing MOSS prompt files")
        return

    selected_voice = (voice_id or DEFAULT_VOICE_ID).strip()
    selected_scenario = scenario if scenario in {"normal", "eager", "cautious"} else "normal"
    upstream_url = _build_moss_ws_url(user_id=user_id)
    resume_requested = bool(session_id and session_id.strip())

    await _send_bridge_event(
        client_ws,
        "bridge.status",
        {
            "stage": "connecting_upstream",
            "message": "正在连接 MOSS Live 实时语音服务…",
            "resuming": resume_requested,
        },
    )

    preferred_key = _session_key_map.get(session_id.strip()) if resume_requested and session_id else None
    candidate_keys = _select_candidate_keys(api_keys, preferred_key=preferred_key)

    moss_ws = None
    used_api_key = ""
    switched_from_preferred = False
    rate_limited_count = 0
    auth_failed_count = 0
    last_status_code: int | None = None
    last_connect_exc: Exception | None = None

    total_keys = len(candidate_keys)
    for idx, candidate_key in enumerate(candidate_keys):
        try:
            moss_ws = await websockets.connect(upstream_url, **_ws_connect_kwargs(candidate_key))
            _clear_key_cooldown(candidate_key)
            used_api_key = candidate_key
            switched_from_preferred = bool(preferred_key and candidate_key != preferred_key)
            logger.info(
                "MOSS upstream connected: key=%s attempt=%d/%d resumed=%s switched_key=%s",
                _mask_key(candidate_key),
                idx + 1,
                total_keys,
                resume_requested,
                switched_from_preferred,
            )
            break
        except InvalidStatus as exc:
            status_code = getattr(getattr(exc, "response", None), "status_code", None)
            last_status_code = status_code
            last_connect_exc = exc
            if status_code == 429:
                rate_limited_count += 1
                _mark_key_cooldown(candidate_key, KEY_COOLDOWN_429_S)
                logger.warning(
                    "Upstream HTTP 429 on key=%s (%d/%d): %s",
                    _mask_key(candidate_key),
                    idx + 1,
                    total_keys,
                    exc,
                )
                if idx + 1 < total_keys:
                    await _send_bridge_event(
                        client_ws,
                        "bridge.status",
                        {
                            "stage": "switching_key",
                            "code": "upstream_http_429",
                            "message": f"当前 MOSS 密钥触发限流（HTTP 429），正在切换备用密钥重试（{idx + 2}/{total_keys}）…",
                            "resuming": resume_requested,
                        },
                    )
                    continue
                break
            if status_code in {401, 403}:
                auth_failed_count += 1
                _mark_key_cooldown(candidate_key, KEY_COOLDOWN_AUTH_S)
                logger.warning(
                    "Upstream HTTP %s on key=%s (%d/%d): %s",
                    status_code,
                    _mask_key(candidate_key),
                    idx + 1,
                    total_keys,
                    exc,
                )
                if idx + 1 < total_keys:
                    await _send_bridge_event(
                        client_ws,
                        "bridge.status",
                        {
                            "stage": "switching_key",
                            "code": f"upstream_http_{status_code}",
                            "message": f"当前 MOSS 密钥鉴权失败（HTTP {status_code}），正在尝试备用密钥（{idx + 2}/{total_keys}）…",
                            "resuming": resume_requested,
                        },
                    )
                    continue
                break
            logger.warning("Upstream handshake failed: status=%s err=%s", status_code, exc)
            break
        except (asyncio.TimeoutError, OSError, InvalidURI) as exc:
            last_connect_exc = exc
            logger.warning("Upstream connection error: %s", exc)
            break

    if moss_ws is None:
        if isinstance(last_connect_exc, InvalidStatus):
            if rate_limited_count > 0 and (
                last_status_code == 429 or rate_limited_count + auth_failed_count == total_keys
            ):
                status_code = 429
                retryable = True
                if total_keys > 1:
                    msg = f"MOSS API 请求过于频繁或并发已满（HTTP 429，已轮询全部 {total_keys} 组密钥），请稍后重试。"
                else:
                    msg = "MOSS API 请求过于频繁或并发已满（HTTP 429），请稍后重试。"
            elif last_status_code in {401, 403}:
                status_code = last_status_code
                retryable = False
                msg = f"MOSS API 鉴权失败（HTTP {status_code}），请检查根目录 .env 中的 MOSS_API_KEY / MOSS_API_KEYS 是否正确有效。"
            else:
                status_code = last_status_code
                retryable = status_code not in {400, 401, 403, 404}
                msg = f"MOSS Live 握手失败（HTTP {status_code or 'unknown'}），请稍后重试。"

            await _send_bridge_event(
                client_ws,
                "bridge.error",
                {
                    "code": f"upstream_http_{status_code or 'error'}",
                    "status_code": status_code,
                    "message": msg,
                    "retryable": retryable,
                    "tried_keys": total_keys,
                },
            )
            await client_ws.close(
                code=1011,
                reason="Upstream HTTP 429" if status_code == 429 else "Upstream handshake failed",
            )
            return

        await _send_bridge_event(
            client_ws,
            "bridge.error",
            {
                "code": "upstream_connect_failed",
                "message": "无法连接 MOSS Live 服务，请检查服务端网络后重试。",
                "retryable": True,
            },
        )
        await client_ws.close(code=1011, reason="Upstream unreachable")
        return

    client_requested_close = False
    session_closed_received = False

    try:
        # 1. Attach or resume session
        attach_payload: dict[str, Any] = {
            "action": "attach_session",
            "session_id": session_id.strip() if resume_requested else None,
        }
        await moss_ws.send(json.dumps(attach_payload, ensure_ascii=False))
        attach_resp = await _wait_for_moss_event(moss_ws, client_ws, {"session_attached"})

        if attach_resp.get("action") == "error":
            err_obj = (attach_resp.get("data") or {}).get("error") or {}
            err_code = err_obj.get("code") or "attach_failed"
            err_msg = err_obj.get("message") or "创建或恢复会话失败"
            if resume_requested and switched_from_preferred:
                err_msg = "已切换备用密钥，但原会话无法跨密钥恢复，将自动新建会话重连（原对话上下文会重置）。"
            await _send_bridge_event(
                client_ws,
                "bridge.error",
                {
                    "code": err_code,
                    "message": err_msg,
                    "retryable": resume_requested,
                    "reset_session": resume_requested,
                },
            )
            return

        active_session_id = (attach_resp.get("data") or {}).get("session_id", "")
        _remember_session_key(active_session_id, used_api_key)
        logger.info(
            "MOSS session attached: session_id=%s resumed=%s skill=%s (%d files)",
            active_session_id,
            resume_requested,
            loaded_skill.name,
            len(loaded_skill.loaded_files),
        )

        # 2. Set voice before session.update (per MOSS Live reference order)
        active_voice_id = selected_voice
        if selected_voice:
            await moss_ws.send(
                json.dumps(
                    {"action": "change_voice", "voice_name": selected_voice},
                    ensure_ascii=False,
                )
            )
            voice_resp = await _wait_for_moss_event(moss_ws, client_ws, {"voice_changed"})
            if voice_resp.get("action") == "voice_changed":
                active_voice_id = (voice_resp.get("data") or {}).get("name") or selected_voice
            else:
                logger.warning("change_voice returned error, continuing with default voice.")

        # 3. Inject server-side socratic-career-midwife skill + live user memory/profile via session.update
        session_config: dict[str, Any] = {
            "persona": {
                "name": "Orbi",
                "aliases": ["小饼"],
                "prompt": voice_persona_prompt,
            },
            "instructions": voice_instructions,
            "reply_language": "zh",
            "scenario": {
                "preset": selected_scenario,
            },
        }
        await moss_ws.send(
            json.dumps({"action": "session.update", "session": session_config}, ensure_ascii=False)
        )
        upd_resp = await _wait_for_moss_event(moss_ws, client_ws, {"session.updated"})
        upd_data = upd_resp.get("data") or {}
        if upd_resp.get("action") == "error" or upd_data.get("error"):
            err_val = upd_data.get("error")
            err_msg = (
                err_val.get("message")
                if isinstance(err_val, dict)
                else (err_val or "会话技能配置失败")
            )
            logger.error("MOSS session.update failed: %s", err_msg)
            await _send_bridge_event(
                client_ws,
                "bridge.error",
                {
                    "code": "session_update_failed",
                    "message": f"会话配置失败：{err_msg}",
                    "retryable": False,
                },
            )
            return

        # 4. Optional client timezone context
        if time_zone:
            tz_clean = re.sub(r"[^A-Za-z0-9_/+.-]", "", time_zone.strip())[:64]
            if tz_clean:
                await moss_ws.send(
                    json.dumps(
                        {
                            "action": "client_context.update",
                            "context": {"time_zone": tz_clean},
                        },
                        ensure_ascii=False,
                    )
                )

        # 5. Optional output speed/volume adjustment
        output_cfg: dict[str, Any] = {"action": "media.output.configure"}
        if speed is not None and 0.5 <= speed <= 1.5 and abs(speed - 1.0) > 1e-3:
            output_cfg["speed"] = round(speed, 2)
        if volume_db is not None and -20.0 <= volume_db <= 16.0 and abs(volume_db) > 1e-3:
            output_cfg["volume_db"] = round(volume_db, 1)
        if len(output_cfg) > 1:
            await moss_ws.send(json.dumps(output_cfg, ensure_ascii=False))

        # 6. Enable microphone input on MOSS Live
        await moss_ws.send(json.dumps({"action": "mic_state", "enabled": True}))

        # 7. Notify browser that full-duplex audio streaming can start
        await _send_bridge_event(
            client_ws,
            "bridge.ready",
            {
                "session_id": active_session_id,
                "voice_id": active_voice_id,
                "model": MOSS_MODEL,
                "skill": loaded_skill.name,
                "resumed": resume_requested,
                "key_switched": switched_from_preferred,
            },
        )

        # --- Full-Duplex Bidirectional Forwarding (with consented transcript capture) ---
        voice_turns_captured = 0
        recorded_user_turns: set[str] = set()
        recorded_assistant_runs: set[str] = set()

        def _maybe_persist_voice_turn(role: str, text: str) -> None:
            nonlocal voice_turns_captured
            if not effective_uid or not text.strip():
                return
            u = store.get_user(effective_uid)
            if not u["consent"]["memory"]:
                return
            emo = detect_emotion(text)["emotion"] if role == "user" else ""
            store.add_message(
                effective_uid,
                session_id=active_session_id or "voice_default",
                role=role,
                content=text.strip(),
                channel="voice",
                emotion=emo,
                scene=scene_context or mode,
            )
            if role == "assistant":
                voice_turns_captured += 1
                if voice_turns_captured % 2 == 0 and (u["consent"]["profile"] or u["consent"]["memory"]):
                    asyncio.create_task(
                        schedule_background_extraction(
                            store,
                            deepseek_client,
                            effective_uid,
                            source="voice",
                            force=False,
                        )
                    )

        async def browser_to_moss() -> None:
            nonlocal client_requested_close
            while True:
                message = await client_ws.receive()
                msg_type = message.get("type")
                if msg_type == "websocket.disconnect":
                    break

                raw_bytes = message.get("bytes")
                if raw_bytes is not None:
                    if raw_bytes:
                        await moss_ws.send(raw_bytes)
                    continue

                raw_text = message.get("text")
                if raw_text is None:
                    continue

                try:
                    payload = json.loads(raw_text)
                except json.JSONDecodeError:
                    continue

                action = payload.get("action")
                if action not in ALLOWED_CLIENT_ACTIONS:
                    logger.debug("Blocked unsupported/restricted client action: %s", action)
                    continue

                if action == "conversation.item.create":
                    item = payload.get("item") or {}
                    if item.get("role") == "user" and item.get("content"):
                        _maybe_persist_voice_turn("user", str(item["content"]))

                if action == "session.close":
                    client_requested_close = True
                    await moss_ws.send(json.dumps({"action": "session.close"}))
                    return

                await moss_ws.send(json.dumps(payload, ensure_ascii=False))

        async def moss_to_browser() -> None:
            nonlocal session_closed_received
            async for packet in moss_ws:
                if isinstance(packet, (bytes, bytearray)):
                    await client_ws.send_bytes(bytes(packet))
                else:
                    await client_ws.send_text(packet)
                    try:
                        parsed = json.loads(packet)
                    except json.JSONDecodeError:
                        continue
                    act = parsed.get("action")
                    data = parsed.get("data") or {}
                    if act in {"input.transcript.done", "input.transcript.revised"}:
                        turn_key = str(data.get("turn") or "")
                        txt = str(data.get("text") or "").strip()
                        if txt and (not turn_key or turn_key not in recorded_user_turns):
                            if turn_key:
                                recorded_user_turns.add(turn_key)
                            _maybe_persist_voice_turn("user", txt)
                    elif act == "output.transcript.done":
                        run_key = str(data.get("run_id") or "")
                        txt = str(data.get("text") or "").strip()
                        if txt and (not run_key or run_key not in recorded_assistant_runs):
                            if run_key:
                                recorded_assistant_runs.add(run_key)
                            _maybe_persist_voice_turn("assistant", txt)
                    elif act == "session.closed":
                        session_closed_received = True
                        return

        up_task = asyncio.create_task(browser_to_moss(), name="browser_to_moss")
        down_task = asyncio.create_task(moss_to_browser(), name="moss_to_browser")

        done, pending = await asyncio.wait(
            {up_task, down_task}, return_when=asyncio.FIRST_COMPLETED
        )

        if up_task in done and down_task in pending:
            if client_requested_close:
                try:
                    await asyncio.wait_for(down_task, timeout=GRACEFUL_CLOSE_TIMEOUT_S)
                except asyncio.TimeoutError:
                    logger.info("Timed out waiting 5s for session.closed receipt.")
                    down_task.cancel()
                except Exception:
                    pass
            else:
                down_task.cancel()
        else:
            for task in pending:
                task.cancel()

        for task in (up_task, down_task):
            if task.done() and not task.cancelled():
                exc = task.exception()
                if exc and not isinstance(exc, (WebSocketDisconnect, ConnectionClosed)):
                    raise exc

    except ConnectionClosed as exc:
        close_code = getattr(exc, "code", 1006)
        close_reason = getattr(exc, "reason", "") or ""
        logger.info("MOSS upstream closed: code=%s reason=%s", close_code, close_reason)
        if not client_requested_close and not session_closed_received:
            reset_session = close_code == 1008 and resume_requested
            retryable = close_code != 1008 or reset_session
            if close_code == 1013:
                friendly = "MOSS 服务并发已满或维护中，正在等待重试…"
            elif close_code == 1008 and reset_session:
                friendly = "原会话已过期，将自动新建会话重新连接…"
            elif close_code == 1008:
                friendly = f"会话参数被服务端拒绝（{close_reason or '1008'}）。"
            else:
                friendly = f"与 MOSS Live 的连接已中断（code {close_code}）。"
            await _send_bridge_event(
                client_ws,
                "bridge.error",
                {
                    "code": f"upstream_closed_{close_code}",
                    "message": friendly,
                    "retryable": retryable,
                    "reset_session": reset_session,
                },
            )
    except asyncio.TimeoutError as exc:
        logger.warning("MOSS handshake timeout: %s", exc)
        await _send_bridge_event(
            client_ws,
            "bridge.error",
            {
                "code": "handshake_timeout",
                "message": "MOSS Live 会话初始化超时，请重试。",
                "retryable": True,
                "reset_session": resume_requested,
            },
        )
    except WebSocketDisconnect:
        logger.info("Browser client disconnected.")
    except Exception as exc:
        logger.exception("Unexpected bridge error: %s", exc)
        await _send_bridge_event(
            client_ws,
            "bridge.error",
            {
                "code": "bridge_internal_error",
                "message": f"实时语音服务异常：{exc}",
                "retryable": True,
            },
        )
    finally:
        if effective_uid:
            try:
                u_end = store.get_user(effective_uid)
                if u_end["consent"]["profile"] or u_end["consent"]["memory"]:
                    asyncio.create_task(
                        schedule_background_extraction(
                            store,
                            deepseek_client,
                            effective_uid,
                            source="voice",
                            force=True,
                        )
                    )
            except Exception:
                pass
        if moss_ws is not None:
            try:
                if not session_closed_received and not client_requested_close:
                    await moss_ws.send(json.dumps({"action": "session.close"}))
                    try:
                        async with asyncio.timeout(2.5):
                            async for packet in moss_ws:
                                if isinstance(packet, str) and '"session.closed"' in packet:
                                    break
                    except Exception:
                        pass
            except Exception:
                pass
            try:
                await moss_ws.close()
            except Exception:
                pass
        try:
            await client_ws.close()
        except Exception:
            pass


if __name__ == "__main__":
    import uvicorn

    host = os.getenv("HOST", "127.0.0.1")
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run(app, host=host, port=port)
