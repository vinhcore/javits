# =====================================================================
# javits-bot — Python Telegram bot
# Multi-stage: deps (uv) → runtime (slim, non-root)
# =====================================================================

# syntax=docker/dockerfile:1.7
FROM python:3.11-slim AS deps
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1
RUN pip install --no-cache-dir uv==0.4.20
COPY apps/bot/pyproject.toml apps/bot/uv.lock* apps/bot/
WORKDIR /app/apps/bot
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-install-project --no-dev || uv sync --no-install-project --no-dev

FROM python:3.11-slim AS runtime
WORKDIR /app/apps/bot
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    PATH="/app/apps/bot/.venv/bin:$PATH" \
    PYTHONPATH="/app/apps/bot/src"
RUN groupadd -r app && useradd -r -m -g app app \
 && apt-get update && apt-get install -y --no-install-recommends curl \
 && rm -rf /var/lib/apt/lists/*
COPY --from=deps --chown=app:app /app/apps/bot/.venv /app/apps/bot/.venv
COPY --chown=app:app apps/bot/ /app/apps/bot/
USER app
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
    CMD curl -fsS http://127.0.0.1:8080/healthz || exit 1
CMD ["python", "-m", "javits_bot"]
