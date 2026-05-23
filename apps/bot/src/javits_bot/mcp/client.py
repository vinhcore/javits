"""HTTPS + HMAC client → ``apps/api`` MCP-style endpoints.

Spec phải khớp 1:1 với ``apps/api/lib/auth/hmac.ts``::

    canonical  = METHOD\\nPATH\\nTIMESTAMP\\nsha256(BODY)
    signature  = hex(HMAC-SHA256(secret, canonical))
    headers    = X-Key-Id, X-Timestamp, X-Signature, X-User-Id

Body phải là **chính xác** chuỗi đã sign — không reformat sau khi sign.
JSON serialization dùng compact separators để đảm bảo determinism.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import time
from typing import Any

import httpx

from javits_bot.core.config import settings
from javits_bot.core.logging import get_logger

logger = get_logger(__name__)


class McpError(Exception):
    """Raised when backend returns non-2xx or `{ok:false}` envelope."""

    def __init__(self, status: int, code: str, message: str, details: Any = None) -> None:
        self.status = status
        self.code = code
        self.message = message
        self.details = details
        super().__init__(f"[{code}] {message}")


def _sign(method: str, path: str, body: str, timestamp: str) -> str:
    body_hash = hashlib.sha256(body.encode("utf-8")).hexdigest()
    canonical = f"{method.upper()}\n{path}\n{timestamp}\n{body_hash}"
    secret = settings.bot_internal_api_key.encode("utf-8")
    return hmac.new(secret, canonical.encode("utf-8"), hashlib.sha256).hexdigest()


class McpClient:
    """Async HTTP client cho MCP endpoints. Một instance per process."""

    def __init__(self, base_url: str | None = None, timeout: float = 15.0) -> None:
        self.base_url = (base_url or settings.api_base_url).rstrip("/")
        self._client = httpx.AsyncClient(timeout=httpx.Timeout(timeout))

    async def call_tool(
        self,
        tool: str,
        *,
        user_id: str,
        payload: dict[str, Any] | None = None,
    ) -> Any:
        """POST ``/api/mcp/tools/<tool>`` on behalf of ``user_id``.

        Returns parsed ``data`` from envelope. Raises :class:`McpError` on failure.
        """
        path = f"/api/mcp/tools/{tool}"
        body = json.dumps(payload or {}, separators=(",", ":"), ensure_ascii=False)
        timestamp = str(int(time.time() * 1000))
        signature = _sign("POST", path, body, timestamp)

        headers = {
            "content-type": "application/json",
            "X-Key-Id": settings.bot_internal_api_key_id,
            "X-Timestamp": timestamp,
            "X-Signature": signature,
            "X-User-Id": user_id,
        }
        url = f"{self.base_url}{path}"

        logger.debug("mcp.call", tool=tool, user_id=user_id, body_len=len(body))

        try:
            resp = await self._client.post(
                url, content=body.encode("utf-8"), headers=headers
            )
        except httpx.HTTPError as e:
            logger.error("mcp.network_error", tool=tool, error=str(e))
            raise McpError(0, "NETWORK_ERROR", str(e)) from e

        try:
            envelope = resp.json()
        except ValueError as e:
            raise McpError(
                resp.status_code,
                "INVALID_RESPONSE",
                resp.text[:200] if resp.text else "non-json body",
            ) from e

        if not isinstance(envelope, dict) or not envelope.get("ok"):
            err = (envelope.get("error") if isinstance(envelope, dict) else {}) or {}
            raise McpError(
                resp.status_code,
                err.get("code") or "UNKNOWN",
                err.get("message") or "Unknown error",
                err.get("details"),
            )

        return envelope.get("data")

    async def claim_pair_code(self, payload: dict[str, Any]) -> Any:
        """POST ``/api/mcp/claim`` to redeem a pair code.

        No ``X-User-Id`` header — that's the whole point: backend resolves
        the userId from the code and tells the bot.
        """
        path = "/api/mcp/claim"
        body = json.dumps(payload or {}, separators=(",", ":"), ensure_ascii=False)
        timestamp = str(int(time.time() * 1000))
        signature = _sign("POST", path, body, timestamp)

        headers = {
            "content-type": "application/json",
            "X-Key-Id": settings.bot_internal_api_key_id,
            "X-Timestamp": timestamp,
            "X-Signature": signature,
        }
        url = f"{self.base_url}{path}"

        logger.debug("mcp.claim_pair_code", body_len=len(body))

        try:
            resp = await self._client.post(
                url, content=body.encode("utf-8"), headers=headers
            )
        except httpx.HTTPError as e:
            logger.error("mcp.network_error", path=path, error=str(e))
            raise McpError(0, "NETWORK_ERROR", str(e)) from e

        try:
            envelope = resp.json()
        except ValueError as e:
            raise McpError(
                resp.status_code,
                "INVALID_RESPONSE",
                resp.text[:200] if resp.text else "non-json body",
            ) from e

        if not isinstance(envelope, dict) or not envelope.get("ok"):
            err = (envelope.get("error") if isinstance(envelope, dict) else {}) or {}
            raise McpError(
                resp.status_code,
                err.get("code") or "UNKNOWN",
                err.get("message") or "Unknown error",
                err.get("details"),
            )

        return envelope.get("data")

    async def poll_reminders(self) -> Any:
        """POST ``/api/mcp/cron/reminders`` to evaluate due reminders.
        Returns a list of messages to send.
        """
        path = "/api/mcp/cron/reminders"
        body = "{}"
        timestamp = str(int(time.time() * 1000))
        signature = _sign("POST", path, body, timestamp)

        headers = {
            "content-type": "application/json",
            "X-Key-Id": settings.bot_internal_api_key_id,
            "X-Timestamp": timestamp,
            "X-Signature": signature,
        }
        url = f"{self.base_url}{path}"

        logger.debug("mcp.poll_reminders")

        try:
            resp = await self._client.post(
                url, content=body.encode("utf-8"), headers=headers
            )
        except httpx.HTTPError as e:
            logger.error("mcp.network_error", path=path, error=str(e))
            raise McpError(0, "NETWORK_ERROR", str(e)) from e

        try:
            envelope = resp.json()
        except ValueError as e:
            raise McpError(
                resp.status_code,
                "INVALID_RESPONSE",
                resp.text[:200] if resp.text else "non-json body",
            ) from e

        if not isinstance(envelope, dict) or not envelope.get("ok"):
            err = (envelope.get("error") if isinstance(envelope, dict) else {}) or {}
            raise McpError(
                resp.status_code,
                err.get("code") or "UNKNOWN",
                err.get("message") or "Unknown error",
                err.get("details"),
            )

        return envelope.get("data")

    async def poll_gmail(self) -> Any:
        """POST ``/api/mcp/cron/gmail`` to evaluate daily Gmail summaries.
        Returns a list of messages to send.
        """
        path = "/api/mcp/cron/gmail"
        body = "{}"
        timestamp = str(int(time.time() * 1000))
        signature = _sign("POST", path, body, timestamp)

        headers = {
            "content-type": "application/json",
            "X-Key-Id": settings.bot_internal_api_key_id,
            "X-Timestamp": timestamp,
            "X-Signature": signature,
        }
        url = f"{self.base_url}{path}"

        logger.debug("mcp.poll_gmail")

        try:
            resp = await self._client.post(
                url, content=body.encode("utf-8"), headers=headers
            )
        except httpx.HTTPError as e:
            logger.error("mcp.network_error", path=path, error=str(e))
            raise McpError(0, "NETWORK_ERROR", str(e)) from e

        try:
            envelope = resp.json()
        except ValueError as e:
            raise McpError(
                resp.status_code,
                "INVALID_RESPONSE",
                resp.text[:200] if resp.text else "non-json body",
            ) from e

        if not isinstance(envelope, dict) or not envelope.get("ok"):
            err = (envelope.get("error") if isinstance(envelope, dict) else {}) or {}
            raise McpError(
                resp.status_code,
                err.get("code") or "UNKNOWN",
                err.get("message") or "Unknown error",
                err.get("details"),
            )

        return envelope.get("data")

    async def close(self) -> None:
        await self._client.aclose()


_singleton: McpClient | None = None


def get_mcp() -> McpClient:
    global _singleton
    if _singleton is None:
        _singleton = McpClient()
    return _singleton


async def close_mcp() -> None:
    global _singleton
    if _singleton is not None:
        await _singleton.close()
        _singleton = None
