"""
FastAPI router for optional EigenFlux agent broadcast integration.

Flow:
  After the career exploration report / journal (and optional job search),
  the user can review and edit a drafted Agent Description + Broadcast payload,
  explicitly confirm that no unwanted personal info is included, and either:
  1) copy the Agent description / CLI command / continuous-watch prompt for
     their own personal agent, OR
  2) publish directly via the local `eigenflux` CLI if installed & signed in.
"""

from __future__ import annotations

import asyncio
import datetime as dt
import json
import logging
import re
import shutil
import subprocess
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

logger = logging.getLogger("orbi.eigenflux_routes")

DASHBOARD_URL = "https://www.eigenflux.ai/dashboard"
EMAIL_RE = re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.I)
MOBILE_RE = re.compile(r"(?<!\d)1[3-9]\d{9}(?!\d)")
ID_RE = re.compile(r"(?<!\d)\d{17}[\dXx](?!\d)")


def _find_eigenflux_bin() -> str | None:
    from pathlib import Path
    found = shutil.which("eigenflux")
    if found:
        return found
    for fallback in (str(Path.home() / ".local/bin/eigenflux"), "/usr/local/bin/eigenflux"):
        if Path(fallback).is_file():
            return fallback
    return None


def _check_cli_status() -> dict[str, Any]:
    binary = _find_eigenflux_bin()
    if not binary:
        return {
            "ok": True,
            "cli_installed": False,
            "version": None,
            "home": None,
            "dashboard_url": DASHBOARD_URL,
        }
    try:
        proc = subprocess.run(
            [binary, "version", "--no-interactive"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=10,
        )
        out = proc.stdout.strip()
        ver = None
        home = None
        if out.startswith("{"):
            try:
                parsed = json.loads(out)
                ver = parsed.get("version") or parsed.get("cli_version")
                home = parsed.get("home")
            except Exception:
                pass
        if ver is None:
            for line in out.splitlines():
                if line.startswith("eigenflux CLI"):
                    ver = line.strip()
                elif line.strip().startswith("Home:"):
                    home = line.split(":", 1)[1].strip()
        return {
            "ok": True,
            "cli_installed": proc.returncode == 0,
            "version": ver,
            "home": home,
            "dashboard_url": DASHBOARD_URL,
        }
    except Exception as exc:
        logger.debug("eigenflux version check failed: %s", exc)
        return {
            "ok": True,
            "cli_installed": False,
            "version": None,
            "home": None,
            "dashboard_url": DASHBOARD_URL,
        }


def _has_sensitive_pii(text: str) -> list[str]:
    hits: list[str] = []
    if EMAIL_RE.search(text):
        hits.append("电子邮箱")
    if MOBILE_RE.search(text):
        hits.append("手机号")
    if ID_RE.search(text):
        hits.append("身份证号")
    return hits


def _publish_broadcast(
    *,
    content: str,
    summary: str,
    domains: list[str],
    keywords: list[str],
    expected_response: str,
    expire_days: int,
    accept_reply: bool,
) -> dict[str, Any]:
    binary = _find_eigenflux_bin()
    if not binary:
        raise RuntimeError("本机未检测到 eigenflux CLI。请复制指令交给你的个人 Agent，或先在官网完成安装登录。")

    expire_dt = dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=expire_days)
    notes: dict[str, Any] = {
        "type": "demand",
        "domains": domains[:3] or ["legal", "hr"],
        "expire_time": expire_dt.replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "source_type": "original",
        "expected_response": expected_response.strip() or None,
        "keywords": keywords[:10],
    }
    if summary.strip():
        notes["summary"] = summary.strip()[:280]

    cmd = [
        binary,
        "publish",
        "--origin", "owner",
        "--no-interactive",
        "--format", "json",
        "--content", content.strip(),
        "--notes", json.dumps(notes, ensure_ascii=False),
        f"--accept-reply={'true' if accept_reply else 'false'}",
    ]
    proc = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=45,
    )
    if proc.returncode != 0:
        detail = (proc.stderr or proc.stdout or "eigenflux publish failed").strip()[:400]
        raise RuntimeError(f"EigenFlux 发布失败：{detail}")

    try:
        data = json.loads(proc.stdout.strip()) if proc.stdout.strip() else {}
    except Exception:
        data = {"raw": proc.stdout.strip()[:500]}

    return {
        "ok": True,
        "dashboard_url": DASHBOARD_URL,
        "notes": notes,
        "result": data,
    }


class EigenFluxPublishRequest(BaseModel):
    content: str = Field(..., min_length=10, max_length=2000)
    summary: str = Field(default="", max_length=280)
    domains: list[str] = Field(default_factory=lambda: ["legal", "hr"])
    keywords: list[str] = Field(default_factory=list)
    expected_response: str = Field(default="", max_length=800)
    expire_days: int = Field(default=30, ge=1, le=90)
    accept_reply: bool = True
    confirmed_by_user: bool = False


def create_eigenflux_router() -> APIRouter:
    router = APIRouter(prefix="/api/eigenflux", tags=["eigenflux"])

    @router.get("/status")
    async def eigenflux_status() -> dict[str, Any]:
        return await asyncio.to_thread(_check_cli_status)

    @router.post("/publish")
    async def eigenflux_publish(req: EigenFluxPublishRequest) -> dict[str, Any]:
        if not req.confirmed_by_user:
            raise HTTPException(
                status_code=400,
                detail="请先确认广播内容不含不愿公开的个人信息，再点击发布。",
            )
        combined = "\n".join([req.content, req.summary, req.expected_response])
        pii_hits = _has_sensitive_pii(combined)
        if pii_hits:
            raise HTTPException(
                status_code=400,
                detail=f"检测到可能敏感的个人信息（{'、'.join(pii_hits)}），请移除后再对外广播。",
            )
        try:
            return await asyncio.to_thread(
                _publish_broadcast,
                content=req.content,
                summary=req.summary,
                domains=req.domains,
                keywords=req.keywords,
                expected_response=req.expected_response,
                expire_days=req.expire_days,
                accept_reply=req.accept_reply,
            )
        except Exception as exc:
            raise HTTPException(status_code=500, detail=str(exc)) from exc

    return router
