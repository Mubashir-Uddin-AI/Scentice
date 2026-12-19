# ── Scentice Production Dockerfile ──
# Multi-stage build: Node 20 frontend builder + Python 3.12 FastAPI runtime

# ── Stage 1: Build React/Vite SPA ──
FROM node:20-alpine AS frontend-builder

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ── Stage 2: FastAPI Python Runtime ──
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq5 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend source (includes alembic.ini, alembic/, entrypoint.sh)
COPY backend/ ./backend/
RUN sed -i 's/\r$//' /app/backend/entrypoint.sh && chmod +x /app/backend/entrypoint.sh

# Copy canonical product/editorial images and built SPA bundle
COPY frontend/images/ ./frontend/images/
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

RUN groupadd --system --gid 10001 scentice \
    && useradd --system --uid 10001 --gid scentice --home-dir /app --shell /usr/sbin/nologin scentice \
    && chown -R scentice:scentice /app

USER scentice

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD python -c "import os, urllib.request; port = os.environ.get('PORT', '8080'); urllib.request.urlopen(f'http://localhost:{port}/api/health')" || exit 1

WORKDIR /app/backend
CMD ["./entrypoint.sh"]
