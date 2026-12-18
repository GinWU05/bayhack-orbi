"""
Async DeepSeek API client (defaulting to `deepseek-flash` with thinking disabled
for low-latency multi-turn chat and reliable structured JSON extraction).
"""

from __future__ import annotations

import json
import logging
import os
import re
from collections.abc import AsyncIterator
from typing import Any

import httpx

logger = logging.getLogger("orbi.deepseek")


class DeepSeekClient:
    def __init__(
        self,
        *,
        api_key: str | None = None,
        base_url: str | None = None,
        model: str | None = None,
        timeout_s: float = 45.0,
    ) -> None:
        self._explicit_key = api_key
        self._explicit_base_url = base_url
        self._explicit_model = model
        self._timeout = httpx.Timeout(timeout_s, connect=12.0)

    @property
    def api_key(self) -> str:
        key = (self._explicit_key or os.getenv("DEEPSEEK_API_KEY", "")).strip()
        if not key or key == "your_deepseek_api_key_here":
            return ""
        return key

    @property
    def base_url(self) -> str:
        return (self._explicit_base_url or os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com")).strip().rstrip("/")

    @property
    def model(self) -> str:
        return (self._explicit_model or os.getenv("DEEPSEEK_MODEL", "deepseek-flash")).strip()

    @property
    def configured(self) -> bool:
        return bool(self.api_key)

    def _headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

    def _chat_url(self) -> str:
        return f"{self.base_url}/chat/completions"

    async def complete_text(
        self,
        messages: list[dict[str, str]],
        *,
        temperature: float = 0.7,
        max_tokens: int = 512,
    ) -> str:
        if not self.configured:
            raise RuntimeError("DEEPSEEK_API_KEY is not configured")

        payload: dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "thinking": {"type": "disabled"},
        }
        async with httpx.AsyncClient(timeout=self._timeout) as client:
            resp = await client.post(self._chat_url(), headers=self._headers(), json=payload)
            resp.raise_for_status()
            data = resp.json()
        choices = data.get("choices") or []
        if not choices:
            return ""
        msg = choices[0].get("message") or {}
        return str(msg.get("content") or "").strip()

    async def complete_json(
        self,
        messages: list[dict[str, str]],
        *,
        temperature: float = 0.2,
        max_tokens: int = 1600,
    ) -> dict[str, Any]:
        if not self.configured:
            raise RuntimeError("DEEPSEEK_API_KEY is not configured")

        payload: dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "response_format": {"type": "json_object"},
            "thinking": {"type": "disabled"},
        }
        async with httpx.AsyncClient(timeout=self._timeout) as client:
            resp = await client.post(self._chat_url(), headers=self._headers(), json=payload)
            resp.raise_for_status()
            data = resp.json()
        choices = data.get("choices") or []
        if not choices:
            return {}
        raw = str((choices[0].get("message") or {}).get("content") or "").strip()
        if not raw:
            return {}
        return self._parse_json_safely(raw)

    async def stream_chat(
        self,
        messages: list[dict[str, str]],
        *,
        temperature: float = 0.75,
        max_tokens: int = 520,
    ) -> AsyncIterator[str]:
        if not self.configured:
            raise RuntimeError("DEEPSEEK_API_KEY is not configured")

        payload: dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": True,
            "thinking": {"type": "disabled"},
        }
        async with httpx.AsyncClient(timeout=self._timeout) as client:
            async with client.stream("POST", self._chat_url(), headers=self._headers(), json=payload) as resp:
                if resp.status_code >= 400:
                    body = await resp.aread()
                    raise RuntimeError(f"DeepSeek HTTP {resp.status_code}: {body.decode('utf-8', 'ignore')[:240]}")
                async for line in resp.aiter_lines():
                    if not line:
                        continue
                    if not line.startswith("data:"):
                        continue
                    chunk_str = line[5:].strip()
                    if not chunk_str or chunk_str == "[DONE]":
                        break
                    try:
                        chunk = json.loads(chunk_str)
                    except json.JSONDecodeError:
                        continue
                    choices = chunk.get("choices") or []
                    if not choices:
                        continue
                    delta = choices[0].get("delta") or {}
                    text = delta.get("content")
                    if text:
                        yield str(text)

    @staticmethod
    def _parse_json_safely(raw: str) -> dict[str, Any]:
        cleaned = raw.strip()
        if cleaned.startswith("```"):
            cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
            cleaned = re.sub(r"\s*```$", "", cleaned)
        try:
            parsed = json.loads(cleaned)
            return parsed if isinstance(parsed, dict) else {}
        except json.JSONDecodeError:
            match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
            if match:
                try:
                    parsed = json.loads(match.group(0))
                    return parsed if isinstance(parsed, dict) else {}
                except json.JSONDecodeError:
                    pass
            logger.warning("Failed to parse JSON from DeepSeek: %s", cleaned[:240])
            return {}
