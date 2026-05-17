"""Tiny aiohttp server exposing ``/healthz`` for Docker HEALTHCHECK.

Khớp với HEALTHCHECK ở ``infra/docker/bot.Dockerfile``::

    HEALTHCHECK CMD curl -fsS http://127.0.0.1:8080/healthz || exit 1
"""

from __future__ import annotations

from aiohttp import web

from javits_bot.core.logging import get_logger

logger = get_logger(__name__)


async def _healthz(_: web.Request) -> web.Response:
    return web.json_response({"ok": True, "service": "javits-bot"})


async def start_health_server(port: int) -> web.AppRunner:
    app = web.Application()
    app.router.add_get("/healthz", _healthz)

    runner = web.AppRunner(app, access_log=None)
    await runner.setup()
    site = web.TCPSite(runner, host="0.0.0.0", port=port)  # noqa: S104 — bind in container
    await site.start()

    logger.info("health.started", port=port)
    return runner
