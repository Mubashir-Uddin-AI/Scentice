---
trigger: model_decision
description: Apply Render Docker deployment, environment variable, and Neon PostgreSQL migration safety rules when editing Dockerfile, entrypoint.sh, docker-compose.yml, database.py, alembic migrations, or deployment configs.
---

# Render & Neon PostgreSQL Deployment Rules

## Multi-Stage Dockerfile (`Dockerfile`)
- Keep the two-stage build:
  - **Stage 1 (`node:20-alpine`)**: `npm ci` then `npm run build` to produce `frontend/dist/`.
  - **Stage 2 (`python:3.12-slim`)**: install `gcc`, `libpq5`, and `requirements.txt`; copy `backend/`, `frontend/images/`, and built `frontend/dist/`.
- Strip CRLF from `backend/entrypoint.sh` (`sed -i 's/\r$//'`) and keep it executable (`chmod +x`).
- Run as the non-root system user `scentice` (`uid/gid 10001`), owning `/app` — never run Uvicorn as `root`.
- Keep the `HEALTHCHECK` hitting `http://localhost:${PORT}/api/health`.
- Do not commit `frontend/dist/` or copy `.env` / `*.db` into the Docker image (verify `.dockerignore`).

## Entrypoint & Proxy Configuration (`backend/entrypoint.sh`)
- Keep `set -e` so startup aborts immediately if migrations fail.
- Run `alembic upgrade head` before `exec python -m uvicorn main:app`.
- Bind `0.0.0.0:${PORT:-8080}` with `--workers "${UVICORN_WORKERS:-2}"`, `--proxy-headers`, and `--forwarded-allow-ips="${FORWARDED_ALLOW_IPS:-127.0.0.1}"` so Render TLS termination and client IPs work accurately for HSTS and SlowAPI.

## Environment Variable Names (Never Hardcode Values)
- **Required runtime vars** (configure in Render dashboard):
  - `SCENTICE_ENV` (must be `production` on Render)
  - `DATABASE_URL`
  - `ENCRYPTION_KEY`
  - `ADMIN_SECRET_KEY`
  - `ADMIN_USERNAME`
  - `ADMIN_PASSWORD_HASH`
  - `ALLOWED_ORIGINS` (explicit HTTPS origin(s), no wildcards)
- **Optional / tuning runtime vars**:
  - `ADMIN_SPA_PATH`
  - `PORT`
  - `UVICORN_WORKERS`
  - `FORWARDED_ALLOW_IPS`
- **Build-time Vite vars** (baked into `frontend/dist` during Docker Stage 1):
  - `VITE_ADMIN_PATH` (must match `ADMIN_SPA_PATH`)
  - `VITE_SUPPORT_WHATSAPP`
  - `VITE_SUPPORT_PHONE`
  - `VITE_BANK_NAME`
  - `VITE_BANK_ACCOUNT_TITLE`
  - `VITE_BANK_IBAN`

## Neon PostgreSQL & Migration Safety
- Production (`SCENTICE_ENV=production`) MUST fail fast if `DATABASE_URL` is missing or points to SQLite — never add a SQLite fallback in prod.
- Keep `postgres://` → `postgresql://` scheme normalization in `backend/database.py` for SQLAlchemy 2 compatibility.
- Keep `pool_pre_ping=True`, `pool_size=5`, and `max_overflow=10` on the PostgreSQL engine to handle Neon serverless idle disconnects cleanly.
- Keep `backend/alembic/env.py` on `pool.NullPool` and ensure every ORM model in `backend/models.py` is imported there.
- Make every Alembic migration additive-first and idempotent (`inspect(bind)` guards for tables, columns, and indexes). Avoid destructive drops or lock-heavy rewrites without a staged migration plan.
- Run `alembic upgrade head` against a disposable DB or local PostgreSQL before pushing; never rely on `init_db()` / `Base.metadata.create_all()` in production.
