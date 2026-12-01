# syntax=docker/dockerfile:1

# ── Stage 1: Build React + TypeScript + Vite + Tailwind Frontend ─────────────
FROM node:22-alpine AS web-builder
WORKDIR /src/web_app
COPY web_app/package.json ./
RUN npm install --no-audit --no-fund
COPY web_app/ ./
RUN npm run build

# ── Stage 2: Python FastAPI Control Plane + Colab Bridge Runtime ─────────────
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONUTF8=1 \
    EASYCOLAB_HOST=0.0.0.0 \
    EASYCOLAB_PORT=8765 \
    EASYCOLAB_DATA_DIR=/data \
    EASYCOLAB_MEDIA_DIR=/data/media \
    HOME=/root

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*

COPY web_server/requirements-web.txt ./web_server/requirements-web.txt
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r ./web_server/requirements-web.txt

COPY VERSION app.py colab_bridge.py runtime_auth.py EasyColab_Server.ipynb ./
COPY web_server/ ./web_server/
COPY --from=web-builder /src/web_app/dist ./web_app/dist

# Ensure ~/.config/colab-cli persists inside /data/colab-cli volume across restarts
RUN mkdir -p /data/colab-cli /data/media /root/.config \
    && rm -rf /root/.config/colab-cli \
    && ln -s /data/colab-cli /root/.config/colab-cli

EXPOSE 8765
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8765/api/health || exit 1

CMD ["sh", "-c", "mkdir -p /data/colab-cli /data/media && exec python -m web_server.main"]
