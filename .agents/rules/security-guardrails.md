---
trigger: model_decision
description: Enforce Scentice security guardrails when modifying authentication, CSP or security headers, CORS, checkout/order endpoints, PII encryption, rate limits, input sanitization, or admin/CMS routes.
---

# Security Guardrails (A+ Hardening)

## Strict Security Headers & CSP (`backend/main.py`)
- Do not weaken `security_headers_middleware` — preserve every header on all responses:
  - `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://res.cloudinary.com; connect-src 'self' https://wa.me; frame-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self';`
  - `X-Frame-Options: DENY`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), interest-cohort=()`
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload` (when `SCENTICE_ENV=production`)
  - `Cache-Control: no-store, no-cache, must-revalidate, private` + `Pragma: no-cache` on `/api/*`
  - Strip `X-Powered-By` and set `Server: Scentice`
- Keep `docs_url`, `redoc_url`, and `openapi_url` set to `None` when `SCENTICE_ENV=production`.
- Preserve the `1 MB` request body size limit (`limit_request_body`) and generic `500` exception handler (never leak tracebacks or PII).

## Fail-Closed HTTPS CORS
- Keep `resolve_allowed_origins()` failing closed at startup:
  - In production, `ALLOWED_ORIGINS` must be explicitly set and every origin must start with `https://`.
  - Reject wildcard `*` in every environment when `allow_credentials=True`.
- Restrict `allow_headers` to `["Content-Type", "Accept"]` (no `Authorization`).

## `HttpOnly` Admin Cookie Auth (`backend/routes/admin.py`)
- Issue HMAC-SHA256 signed tokens inside `scentice_admin_session` with `httponly=True`, `samesite="lax"`, `secure=IS_PRODUCTION`, `path="/api"`, and `TOKEN_EXPIRY_SECONDS = 7200` (2h TTL).
- Never revert to `localStorage` tokens or `Authorization: Bearer` headers.
- Preserve constant-time comparison (`hmac.compare_digest` / `secrets.compare_digest`) for username, signature, and password checks.
- Keep progressive per-IP failed-login lockout (`5` failures → `15 min` HTTP `429` with `Retry-After`).
- Protect every admin endpoint and CMS write endpoint (`POST /api/layout`, `PUT /api/layout`, `PUT /api/admin/pages/{page_key}`) with `Depends(require_admin)`.

## Encryption, Hashing & Input Sanitization (`backend/security.py`)
- **Fernet AES-256 PII**: Encrypt `Order.phone` and `Order.address` via `encrypt_pii()` before DB writes; call `decrypt_pii()` strictly inside admin-authenticated routes.
- **PBKDF2-HMAC-SHA256**: Hash admin passwords with `600,000` iterations and a 32-byte random salt (`hash_password` / `verify_password`).
- **Keyed phone hash**: Use `hash_phone()` (HMAC-SHA256 keyed with `ADMIN_SECRET_KEY`) for order dedup and pending-cap lookups — never store plaintext phones in indexed columns.
- **XSS sanitization**: Pass all user text and recursive CMS payloads through `nh3`-based `sanitize_input()` / `sanitize_content()`. Escape `LIKE` wildcards (`\`, `%`, `_`) in search queries.

## Rate Limits & Duplicate Order Guards
- Preserve SlowAPI route limits:
  - `POST /api/orders` & `POST /api/contact`: `3/minute;10/hour`
  - `POST /api/admin/login` & `POST /api/perfumes/{id}/reviews`: `5/minute`
  - `GET /api/orders/verify/{ref}` & `POST /api/coupons/validate`: `10/minute`
  - `GET /api/shipping-info`: `20/minute`
  - `GET /api/perfumes` & `GET /api/perfumes/search`: `30/minute`
- Preserve `order_fingerprint` 10-minute duplicate guard (rejects identical non-`Cancelled` order with HTTP `409`).
- Preserve active pending order cap (`>= 2` orders in `Pending`/`Pending_Verify` per `phone_hash` → HTTP `429`).
- Keep `generate_order_ref()` entropy at 5 bytes (`SCT-KHI-<10-HEX>`).
