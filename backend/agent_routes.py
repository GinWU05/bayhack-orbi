"""
FastAPI router for the Orbi AI Pet Career Companion Agent:
- Bootstrap & opt-in consent management
- Streaming multi-turn text chat (DeepSeek Flash via SSE)
- Proactive greetings, pre-game guidance, post-game debriefs, and idle nudges
- 8-dimension profile CRUD (confirm / edit / resolve conflict / reject / delete)
- Long-term memory & 14-day micro-experiment management
- Game event ingestion & full user data wipe
"""

from __future__ import annotations

import asyncio
import json
import logging
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from agent_core import (
    build_agent_system_prompt,
    build_quick_replies,
    detect_emotion,
    generate_proactive_message,
    run_profile_and_memory_extraction,
)
from llm_client import DeepSeekClient
from store import DIMENSION_KEYS, OrbiStore

logger = logging.getLogger("orbi.agent_routes")

# Guard against concurrent overlapping extraction jobs per user
_extract_locks: dict[str, asyncio.Lock] = {}


def _get_extract_lock(user_id: str) -> asyncio.Lock:
    lock = _extract_locks.get(user_id)
    if lock is None:
        lock = asyncio.Lock()
        _extract_locks[user_id] = lock
    return lock


async def schedule_background_extraction(
    store: OrbiStore,
    llm: DeepSeekClient,
    user_id: str,
    *,
    source: str = "chat",
    force: bool = False,
    game_run: dict[str, Any] | None = None,
) -> dict[str, Any]:
    lock = _get_extract_lock(user_id)
    if lock.locked() and not force:
        return {"skipped": True, "reason": "extraction_in_progress", "updated_items": [], "memory": None}
    async with lock:
        return await run_profile_and_memory_extraction(
            store,
            llm,
            user_id,
            source=source,
            force=force,
            game_run=game_run,
        )


# --- Pydantic Request Schemas ---


class ConsentRequest(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=128)
    memory: bool | None = None
    profile: bool | None = None
    game: bool | None = None
    display_name: str | None = Field(default=None, max_length=32)


class EphemeralTurn(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=128)
    session_id: str = Field(default="text_default", max_length=128)
    message: str = Field(..., min_length=1, max_length=1200)
    mode: str = Field(default="free", max_length=32)
    scene: str = Field(default="", max_length=160)
    ephemeral_history: list[EphemeralTurn] = Field(default_factory=list)


class ProactiveRequest(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=128)
    trigger: str = Field(default="greeting", max_length=32)
    scene: str = Field(default="", max_length=160)
    pack_id: str = Field(default="LD-01", max_length=40)
    extra_note: str = Field(default="", max_length=400)
    save_to_history: bool = True


class ProfileItemCreateRequest(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=128)
    dimension: str
    key: str = Field(..., min_length=1, max_length=48)
    value: str = Field(..., min_length=1, max_length=240)
    status: str = Field(default="confirmed")


class ProfileItemUpdateRequest(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=128)
    value: str | None = Field(default=None, max_length=240)
    status: str | None = None
    accept_conflict: bool = False
    dismiss_conflict: bool = False


class ExtractTriggerRequest(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=128)
    source: str = Field(default="chat", max_length=24)
    force: bool = True


class MemoryUpdateRequest(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=128)
    status: str | None = None
    summary: str | None = Field(default=None, max_length=500)


class GameEventRequest(BaseModel):
    user_id: str = Field(..., min_length=1, max_length=128)
    event_type: str = Field(..., min_length=1, max_length=40)
    payload: dict[str, Any] = Field(default_factory=dict)


def _sse_pack(event: str, data: dict[str, Any]) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def create_agent_router(
    store: OrbiStore,
    llm: DeepSeekClient,
    skill_dir_resolver: Any,
) -> APIRouter:
    router = APIRouter(prefix="/api/agent", tags=["orbi-agent"])

    @router.get("/bootstrap")
    async def agent_bootstrap(user_id: str = Query(..., min_length=1, max_length=128)) -> dict[str, Any]:
        snapshot = store.get_user_snapshot(user_id)
        return {
            "ok": True,
            "llm_configured": llm.configured,
            "llm_model": llm.model,
            "snapshot": snapshot,
        }

    @router.post("/consent")
    async def update_consent(req: ConsentRequest) -> dict[str, Any]:
        store.update_consent(
            req.user_id,
            memory=req.memory,
            profile=req.profile,
            game=req.game,
            display_name=req.display_name,
        )
        return {"ok": True, "snapshot": store.get_user_snapshot(req.user_id)}

    @router.post("/proactive")
    async def proactive_message(req: ProactiveRequest) -> dict[str, Any]:
        skill_dir: Path = skill_dir_resolver()
        res = await generate_proactive_message(
            store,
            llm,
            skill_dir,
            req.user_id,
            trigger=req.trigger,
            scene=req.scene,
            pack_id=req.pack_id,
            extra_note=req.extra_note,
        )
        user = store.get_user(req.user_id)
        if req.save_to_history and req.trigger in {"greeting", "pre_game", "post_game"} and user["consent"]["memory"]:
            recent = store.get_recent_messages(req.user_id, limit=1)
            if not recent or recent[-1].get("content") != res.get("message"):
                store.add_message(
                    req.user_id,
                    session_id="text_default",
                    role="assistant",
                    content=res.get("message", ""),
                    channel="text",
                    scene=req.scene or req.trigger,
                )
        return {"ok": True, **res}

    @router.post("/chat")
    async def stream_chat_endpoint(req: ChatRequest) -> StreamingResponse:
        if not llm.configured:
            raise HTTPException(
                status_code=503,
                detail="服务端未配置 DEEPSEEK_API_KEY，请在仓库根目录 .env 中配置后重试。",
            )

        user = store.get_user(req.user_id)
        consent = user["consent"]
        emotion_info = detect_emotion(req.message)
        snapshot = store.get_user_snapshot(req.user_id)
        skill_dir: Path = skill_dir_resolver()

        _, system_prompt = build_agent_system_prompt(
            skill_dir,
            snapshot,
            mode=req.mode,
            scene_context=req.scene,
            emotion_guidance=emotion_info["guidance"],
            compact_for_voice=False,
        )

        # Build short-term conversation history
        history_msgs: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
        if consent["memory"]:
            recent = store.get_recent_messages(req.user_id, limit=16)
            for m in recent:
                history_msgs.append({"role": m["role"], "content": m["content"]})
            store.add_message(
                req.user_id,
                session_id=req.session_id,
                role="user",
                content=req.message,
                channel="text",
                emotion=emotion_info["emotion"],
                scene=req.scene or req.mode,
            )
        else:
            for turn in req.ephemeral_history[-12:]:
                if turn.role in {"user", "assistant"} and turn.content.strip():
                    history_msgs.append({"role": turn.role, "content": turn.content.strip()[:1200]})

        history_msgs.append({"role": "user", "content": req.message})

        async def event_stream():
            yield _sse_pack(
                "meta",
                {
                    "emotion": emotion_info["emotion"],
                    "emotion_label": emotion_info["label"],
                    "expression": emotion_info["expression"],
                    "mode": req.mode,
                    "persisted": bool(consent["memory"]),
                },
            )

            chunks: list[str] = []
            try:
                async for delta in llm.stream_chat(history_msgs, temperature=0.75, max_tokens=480):
                    chunks.append(delta)
                    yield _sse_pack("delta", {"text": delta})
            except Exception as exc:
                logger.exception("DeepSeek stream failed: %s", exc)
                yield _sse_pack("error", {"message": f"Orbi 暂时走神了：{exc}"})
                return

            full_reply = "".join(chunks).strip()
            extraction_scheduled = False

            if full_reply and consent["memory"]:
                store.add_message(
                    req.user_id,
                    session_id=req.session_id,
                    role="assistant",
                    content=full_reply,
                    channel="text",
                    emotion=emotion_info["emotion"],
                    scene=req.scene or req.mode,
                )

            if full_reply and (consent["profile"] or consent["memory"]):
                extraction_scheduled = True
                asyncio.create_task(
                    schedule_background_extraction(
                        store,
                        llm,
                        req.user_id,
                        source="chat",
                        force=False,
                    )
                )

            fresh_snap = store.get_user_snapshot(req.user_id)
            suggestions = build_quick_replies(req.mode, fresh_snap, emotion=emotion_info["emotion"])
            yield _sse_pack(
                "done",
                {
                    "reply": full_reply,
                    "emotion": emotion_info["emotion"],
                    "emotion_label": emotion_info["label"],
                    "expression": emotion_info["expression"],
                    "suggestions": suggestions,
                    "extraction_scheduled": extraction_scheduled,
                },
            )

        return StreamingResponse(
            event_stream(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )

    @router.get("/profile")
    async def get_profile(user_id: str = Query(..., min_length=1, max_length=128)) -> dict[str, Any]:
        return {"ok": True, "snapshot": store.get_user_snapshot(user_id)}

    @router.post("/profile/items")
    async def create_profile_item(req: ProfileItemCreateRequest) -> dict[str, Any]:
        if req.dimension not in DIMENSION_KEYS:
            raise HTTPException(status_code=400, detail=f"Unsupported dimension: {req.dimension}")
        item = store.upsert_profile_item(
            req.user_id,
            dimension=req.dimension,
            item_key=req.key,
            value=req.value,
            status=req.status if req.status in {"confirmed", "inferred"} else "confirmed",
            confidence=1.0,
            evidence_quote="用户在档案中手动填写",
            source="manual",
        )
        return {"ok": True, "item": item, "snapshot": store.get_user_snapshot(req.user_id)}

    @router.patch("/profile/items/{item_id}")
    async def patch_profile_item(item_id: int, req: ProfileItemUpdateRequest) -> dict[str, Any]:
        item = store.update_profile_item(
            req.user_id,
            item_id,
            value=req.value,
            status=req.status,
            accept_conflict=req.accept_conflict,
            dismiss_conflict=req.dismiss_conflict,
        )
        if item is None:
            raise HTTPException(status_code=404, detail="Profile item not found")
        return {"ok": True, "item": item, "snapshot": store.get_user_snapshot(req.user_id)}

    @router.delete("/profile/items/{item_id}")
    async def remove_profile_item(
        item_id: int, user_id: str = Query(..., min_length=1, max_length=128)
    ) -> dict[str, Any]:
        deleted = store.delete_profile_item(user_id, item_id)
        if not deleted:
            raise HTTPException(status_code=404, detail="Profile item not found")
        return {"ok": True, "snapshot": store.get_user_snapshot(user_id)}

    @router.post("/profile/extract")
    async def trigger_profile_extract(req: ExtractTriggerRequest) -> dict[str, Any]:
        latest_run = store.get_latest_game_run(req.user_id)
        result = await schedule_background_extraction(
            store,
            llm,
            req.user_id,
            source=req.source,
            force=req.force,
            game_run=latest_run if req.source == "game" else None,
        )
        return {"ok": True, "extraction": result, "snapshot": store.get_user_snapshot(req.user_id)}

    @router.patch("/memories/{memory_id}")
    async def patch_memory(memory_id: int, req: MemoryUpdateRequest) -> dict[str, Any]:
        mem = store.update_memory(req.user_id, memory_id, status=req.status, summary=req.summary)
        if mem is None:
            raise HTTPException(status_code=404, detail="Memory item not found")
        return {"ok": True, "memory": mem, "snapshot": store.get_user_snapshot(req.user_id)}

    @router.delete("/memories/{memory_id}")
    async def remove_memory(
        memory_id: int, user_id: str = Query(..., min_length=1, max_length=128)
    ) -> dict[str, Any]:
        deleted = store.delete_memory(user_id, memory_id)
        if not deleted:
            raise HTTPException(status_code=404, detail="Memory item not found")
        return {"ok": True, "snapshot": store.get_user_snapshot(user_id)}

    @router.post("/game-events")
    async def ingest_game_event(req: GameEventRequest) -> dict[str, Any]:
        user = store.get_user(req.user_id)
        consent = user["consent"]
        if not (consent["game"] or consent["memory"]):
            return {"ok": True, "recorded": False, "reason": "no_consent"}

        run = store.record_game_event(req.user_id, req.event_type, req.payload)

        # After evening reflection, asynchronously derive tentative career insights from game behavior
        if req.event_type == "scene.reflect" and consent["profile"] and llm.configured:
            asyncio.create_task(
                schedule_background_extraction(
                    store,
                    llm,
                    req.user_id,
                    source="game",
                    force=True,
                    game_run=run,
                )
            )
        return {"ok": True, "recorded": True, "game_run": run}

    @router.delete("/messages")
    async def clear_user_messages(user_id: str = Query(..., min_length=1, max_length=128)) -> dict[str, Any]:
        deleted = store.clear_messages(user_id)
        return {"ok": True, "deleted": deleted, "snapshot": store.get_user_snapshot(user_id)}

    @router.delete("/user-data")
    async def wipe_all_user_data(user_id: str = Query(..., min_length=1, max_length=128)) -> dict[str, Any]:
        counts = store.wipe_user_data(user_id)
        return {"ok": True, "deleted": counts, "snapshot": store.get_user_snapshot(user_id)}

    return router
