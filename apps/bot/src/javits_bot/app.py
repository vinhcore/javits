"""Bot application — build PTB app, wire handlers, run alongside health server."""

from __future__ import annotations

import asyncio
import signal
from contextlib import suppress

from telegram.ext import Application, CommandHandler, MessageHandler, filters

from javits_bot.core.config import settings
from javits_bot.core.health import start_health_server
from javits_bot.core.logging import configure_logging, get_logger
from javits_bot.handlers import expense as h_expense
from javits_bot.handlers import fallback as h_fallback
from javits_bot.handlers import help as h_help
from javits_bot.handlers import pair as h_pair
from javits_bot.handlers import habit as h_habit
from javits_bot.handlers import start as h_start
from javits_bot.handlers import income as h_income
from javits_bot.mcp.client import close_mcp

from typing import Any

configure_logging()
logger = get_logger("javits_bot")


def build_app() -> Application[Any, Any, Any, Any, Any, Any]:
    app = Application.builder().token(settings.telegram_bot_token).build()

    # Onboarding
    app.add_handler(CommandHandler("start", h_start.start))
    app.add_handler(CommandHandler("help", h_help.help_cmd))

    # Pairing
    app.add_handler(CommandHandler("pair", h_pair.pair))
    app.add_handler(CommandHandler("whoami", h_pair.whoami))
    app.add_handler(CommandHandler("unpair", h_pair.unpair))

    # Ledger
    app.add_handler(CommandHandler("expense", h_expense.expense))
    app.add_handler(CommandHandler("recent", h_expense.recent))
    app.add_handler(CommandHandler("undo", h_expense.undo))
    app.add_handler(CommandHandler("income", h_income.income))
    app.add_handler(CommandHandler("thu", h_income.income))

    # Goal & Habit
    app.add_handler(CommandHandler("checklist", h_habit.checklist))

    # Fallbacks (LAST — order matters in PTB)
    app.add_handler(MessageHandler(filters.PHOTO, h_fallback.photo_fallback))
    app.add_handler(MessageHandler(filters.COMMAND, h_fallback.unknown))
    app.add_handler(
        MessageHandler(filters.TEXT & ~filters.COMMAND, h_fallback.text_fallback)
    )

    return app


async def main() -> None:
    use_webhook = bool(settings.bot_webhook_url)
    logger.info(
        "bot.starting",
        provider=settings.llm_provider,
        api=settings.api_base_url,
        dev_mode=settings.dev_mode,
        mode="webhook" if use_webhook else "polling",
    )

    health_runner = await start_health_server(settings.bot_health_port)
    app = build_app()

    await app.initialize()
    await app.start()
    if app.updater is None:
        raise RuntimeError("Application has no updater (PTB internal)")

    if use_webhook:
        # bot_webhook_url is non-None inside this branch
        webhook_url = f"{settings.bot_webhook_url.rstrip('/')}{settings.bot_webhook_path}"  # type: ignore[union-attr]
        await app.updater.start_webhook(
            listen="0.0.0.0",  # noqa: S104 — local dev / container; bind public via ngrok
            port=settings.bot_webhook_port,
            url_path=settings.bot_webhook_path.lstrip("/"),
            webhook_url=webhook_url,
            secret_token=settings.bot_webhook_secret,
            drop_pending_updates=True,
        )
        logger.info("bot.ready", webhook_url=webhook_url)
    else:
        await app.updater.start_polling(drop_pending_updates=True)
        logger.info("bot.ready")

    # Run until SIGTERM/SIGINT
    stop_event = asyncio.Event()
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        with suppress(NotImplementedError):  # Windows
            loop.add_signal_handler(sig, stop_event.set)
    await stop_event.wait()

    logger.info("bot.shutting_down")
    with suppress(Exception):
        await app.updater.stop()
    with suppress(Exception):
        await app.stop()
    with suppress(Exception):
        await app.shutdown()
    await close_mcp()
    await health_runner.cleanup()
    logger.info("bot.stopped")


def run() -> None:
    """Console-script entrypoint (`javits-bot`)."""
    asyncio.run(main())
