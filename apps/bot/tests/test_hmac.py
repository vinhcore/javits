"""Verify HMAC sign khớp với spec backend (`apps/api/lib/auth/hmac.ts`)."""

from __future__ import annotations

import hashlib
import hmac

from javits_bot.mcp.client import _sign


def test_sign_matches_canonical() -> None:
    """Reproduce canonical = METHOD\\nPATH\\nTS\\nsha256(BODY)."""
    method = "POST"
    path = "/api/mcp/tools/expense.add"
    body = '{"amount":50000,"category":"cafe"}'
    timestamp = "1730000000000"

    expected_body_hash = hashlib.sha256(body.encode()).hexdigest()
    expected_canonical = f"{method}\n{path}\n{timestamp}\n{expected_body_hash}"

    # Use a known secret (mock settings)
    from javits_bot.core import config as cfg

    saved_key = cfg.settings.bot_internal_api_key
    cfg.settings.bot_internal_api_key = "x" * 64  # type: ignore[misc]
    try:
        actual = _sign(method, path, body, timestamp)
        expected = hmac.new(
            ("x" * 64).encode(), expected_canonical.encode(), hashlib.sha256
        ).hexdigest()
        assert actual == expected
    finally:
        cfg.settings.bot_internal_api_key = saved_key  # type: ignore[misc]
