"""Bot application — build PTB app, wire handlers, run alongside health server."""

from __future__ import annotations

import asyncio
import signal
from contextlib import suppress

from telegram import InlineKeyboardMarkup, LinkPreviewOptions
from telegram.ext import Application, CommandHandler, MessageHandler, filters, ContextTypes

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
from javits_bot.handlers import reminder as h_reminder
from javits_bot.handlers import web as h_web
from javits_bot.mcp.client import close_mcp, get_mcp, McpError

from typing import Any

configure_logging()
logger = get_logger("javits_bot")

async def poll_reminders_task(context: ContextTypes.DEFAULT_TYPE) -> None:
    try:
        mcp = get_mcp()
        data = await mcp.poll_reminders()
        messages = data.get("messages", [])
        for msg in messages:
            chat_id = msg.get("chatId")
            text = msg.get("text")
            reply_markup_raw = msg.get("replyMarkup")
            reply_markup = None
            if reply_markup_raw:
                try:
                    reply_markup = InlineKeyboardMarkup.de_json(reply_markup_raw, context.bot)
                except Exception as ex:
                    logger.error("bot.poll_reminders.parse_markup_error", error=str(ex))

            if chat_id and text:
                try:
                    await context.bot.send_message(
                        chat_id=chat_id,
                        text=text,
                        parse_mode="Markdown",
                        reply_markup=reply_markup,
                        link_preview_options=LinkPreviewOptions(is_disabled=True),
                    )
                except Exception as e:
                    logger.error("bot.poll_reminders.send_error", chat_id=chat_id, error=str(e))
    except McpError as e:
        logger.error("bot.poll_reminders.mcp_error", error=str(e))
    except Exception as e:
        logger.error("bot.poll_reminders.unknown_error", error=str(e))


async def poll_gmail_task(context: ContextTypes.DEFAULT_TYPE) -> None:
    try:
        mcp = get_mcp()
        data = await mcp.poll_gmail()
        messages = data.get("messages", [])
        for msg in messages:
            chat_id = msg.get("chatId")
            text = msg.get("text")
            reply_markup_raw = msg.get("replyMarkup")
            reply_markup = None
            if reply_markup_raw:
                try:
                    reply_markup = InlineKeyboardMarkup.de_json(reply_markup_raw, context.bot)
                except Exception as ex:
                    logger.error("bot.poll_gmail.parse_markup_error", error=str(ex))

            if chat_id and text:
                try:
                    await context.bot.send_message(
                        chat_id=chat_id,
                        text=text,
                        parse_mode="Markdown",
                        reply_markup=reply_markup,
                        link_preview_options=LinkPreviewOptions(is_disabled=True),
                    )
                except Exception as e:
                    logger.error("bot.poll_gmail.send_error", chat_id=chat_id, error=str(e))
    except McpError as e:
        logger.error("bot.poll_gmail.mcp_error", error=str(e))
    except Exception as e:
        logger.error("bot.poll_gmail.unknown_error", error=str(e))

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

    # Goal & Habit & Concierge
    app.add_handler(CommandHandler("checklist", h_habit.checklist))
    app.add_handler(CommandHandler("nhacnho", h_reminder.reminder_cmd))
    app.add_handler(CommandHandler("remind", h_reminder.reminder_cmd))

    # Web Dashboard
    app.add_handler(CommandHandler("web", h_web.web_cmd))
    app.add_handler(CommandHandler("dashboard", h_web.web_cmd))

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

    if app.job_queue:
        # Check every 60 seconds (1 minute) for due reminders
        app.job_queue.run_repeating(poll_reminders_task, interval=60, first=10)
        # Check every 5 minutes (300 seconds) for daily Gmail summaries
        app.job_queue.run_repeating(poll_gmail_task, interval=300, first=20)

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
