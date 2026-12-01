#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

HOST="${EASYCOLAB_HOST:-127.0.0.1}"
PORT="${EASYCOLAB_PORT:-8765}"
VENV_DIR="$ROOT_DIR/.venv"
PY_BIN="$VENV_DIR/bin/python"

if [ ! -x "$PY_BIN" ]; then
  echo "[EasyColab Web] Creating Python virtual environment in .venv..."
  python3 -m venv "$VENV_DIR"
fi

echo "[EasyColab Web] Checking Python backend dependencies..."
if ! "$PY_BIN" -c "import fastapi, uvicorn, httpx, colab_cli" >/dev/null 2>&1; then
  "$PY_BIN" -m pip install --upgrade pip
  "$PY_BIN" -m pip install -r "$ROOT_DIR/web_server/requirements-web.txt"
fi

if [ ! -f "$ROOT_DIR/web_app/dist/index.html" ] || [ "${EASYCOLAB_REBUILD_WEB:-0}" = "1" ]; then
  if command -v npm >/dev/null 2>&1; then
    echo "[EasyColab Web] Building React frontend with local npm..."
    (cd "$ROOT_DIR/web_app" && npm install && npm run build)
  elif command -v docker >/dev/null 2>&1; then
    echo "[EasyColab Web] Local npm not found; building React frontend via node:22-alpine Docker container..."
    docker run --rm -u "$(id -u):$(id -g)" -v "$ROOT_DIR/web_app:/app" -w /app \
      -e npm_config_cache=/tmp/.npm \
      node:22-alpine sh -c "npm install --no-audit --no-fund && npm run build"
  else
    echo "[EasyColab Web] ERROR: web_app/dist not found and neither npm nor docker is available." >&2
    exit 1
  fi
fi

echo "[EasyColab Web] Starting server at http://${HOST}:${PORT}"
export EASYCOLAB_HOST="$HOST"
export EASYCOLAB_PORT="$PORT"
exec "$PY_BIN" -m web_server.main
