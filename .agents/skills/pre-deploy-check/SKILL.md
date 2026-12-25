---
name: pre-deploy-check
description: >-
  Run the Scentice pre-deployment verification checklist before pushing to Render:
  executes backend pytest, frontend production build, security header/CORS/auth
  regression checks, Alembic head check, and git status audit.
---

# Scentice Pre-Deploy Verification Checklist

Run these steps sequentially before pushing changes intended for Render / Neon PostgreSQL. Use `;` instead of `&&` on Windows PowerShell 5.1.

## 1. Run Backend Tests (`pytest`)
- Execute:
  `pytest tests/integration/test_suite.py -v`
- Confirm all tests pass with exit code `0`.
- Verify no stray `scentice_test.db` remains in the repo root or `backend/` after the run.

## 2. Run Frontend Type Check & Production Build
- Execute:
  `cd frontend; npm run build`
- Confirm both `tsc --noEmit` and `vite build` succeed with zero errors.
- Return to repo root before subsequent commands (each `run_command` starts in repo root).

## 3. Check Alembic Migration Integrity
- Execute:
  `cd backend; alembic heads`
- Confirm there is exactly **one** revision head.
- If `backend/models.py` changed in `git diff`, confirm a corresponding idempotent migration exists under `backend/alembic/versions/` and is wired into `backend/alembic/env.py`.

## 4. Audit for Security & Route Regressions
Inspect `git diff` (and check the target files directly if modified):
- **CSP & Security Headers (`backend/main.py`)**: Confirm `Content-Security-Policy` (no new `'unsafe-eval'`, wildcard `*`, or unapproved hosts), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS preload in prod, `Cache-Control: no-store` on `/api/*`, `Server: Scentice`, `1 MB` body limit, and disabled `/docs`, `/redoc`, `/openapi.json` in prod.
- **CORS (`backend/main.py`)**: Confirm `resolve_allowed_origins()` still fails closed on missing/non-HTTPS origins in prod and rejects `*`.
- **Auth & PII (`backend/routes/admin.py`, `backend/security.py`)**: Confirm `scentice_admin_session` cookie keeps `httponly=True`, `samesite="lax"`, `secure=IS_PRODUCTION`, `path="/api"`, 2h TTL, IP lockout, `Depends(require_admin)` on admin and CMS write routes, Fernet PII encryption/decryption, and PBKDF2 hashing.
- **Checkout & Catalog (`backend/routes/orders.py`, `backend/routes/perfumes.py`, `backend/schemas.py`)**: Confirm sorted `.with_for_update()` locking, 10-min duplicate fingerprint (`409`), max-2 pending orders per `phone_hash` (`429`), and public `PerfumeResponse` exposes `in_stock: bool` only (no `stock_quantity`).
- **Admin Route Obscurity**: Confirm `VITE_ADMIN_PATH` (`frontend/src/App.tsx`) and `ADMIN_SPA_PATH` (`backend/main.py`) remain in sync and are not linked in public header, footer, or `sitemap.xml`.
- **Dockerfile & Entrypoint**: If touched, confirm non-root `USER scentice`, CRLF strip on `entrypoint.sh`, `alembic upgrade head` before Uvicorn, and zero hardcoded secrets.

## 5. Verify Git Hygiene
- Execute:
  `git status --short; git diff --stat`
- Confirm NO `.env`, `*.db`, `scentice_test.db`, `frontend/dist/`, raw credentials, or unintended files are staged or untracked.

## 6. Report Pass/Fail Summary
Return a concise markdown table:

| Check | Status | Notes |
| :--- | :--- | :--- |
| Backend `pytest` | Pass / Fail | test count or error |
| Frontend `npm run build` | Pass / Fail | tsc + vite result |
| Alembic `heads` | Pass / Fail | head revision ID |
| Security / Auth / CSP audit | Pass / Fail | key findings or "no regressions" |
| `git status` hygiene | Pass / Fail | untracked/staged check |

Conclude clearly: **Ready to push to Render** or **Blocked — fix listed items first**.
