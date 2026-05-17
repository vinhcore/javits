# =====================================================================
# javits-api — Next.js standalone backend
# Multi-stage: deps → build → runtime (slim, non-root, healthcheck)
# Filled in trong Step 2 (Backend scaffold). Stub hiện tại chỉ tham chiếu.
# =====================================================================

# syntax=docker/dockerfile:1.7
FROM node:20-alpine AS deps
WORKDIR /app
RUN apk add --no-cache openssl
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
# COPY packages/shared-types/package.json packages/shared-types/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter @javits/api... || pnpm install --filter @javits/api...

FROM node:20-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
COPY --from=deps /app /app
COPY . .
ENV SKIP_ENV_VALIDATION=1
RUN pnpm -F @javits/api prisma:generate \
 && pnpm -F @javits/api build

FROM node:20-alpine AS runtime
WORKDIR /app
RUN apk add --no-cache openssl
ENV NODE_ENV=production PORT=3001 HOSTNAME="0.0.0.0"
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /app/apps/api/.next/standalone ./
COPY --from=build --chown=app:app /app/apps/api/.next/static ./apps/api/.next/static
COPY --from=build --chown=app:app /app/apps/api/prisma ./apps/api/prisma
USER app
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
    CMD wget -qO- http://127.0.0.1:3001/api/health || exit 1
CMD ["node", "apps/api/server.js"]
