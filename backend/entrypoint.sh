#!/bin/sh
set -e

echo "[Scentice] Running database migrations..."
alembic upgrade head

PORT="${PORT:-8080}"
WORKERS="${UVICORN_WORKERS:-2}"

echo "[Scentice] Starting Uvicorn on 0.0.0.0:${PORT} with ${WORKERS} workers..."
exec python -m uvicorn main:app --host 0.0.0.0 --port "${PORT}" --workers "${WORKERS}" --proxy-headers --forwarded-allow-ips="${FORWARDED_ALLOW_IPS:-127.0.0.1}"
