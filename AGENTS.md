# Scentice — Agent Instructions

Luxury Pakistani perfume e-commerce platform built with a **React 19 / Vite 8 / Tailwind CSS 3 / shadcn/ui** SPA (`frontend/`) and a **FastAPI / SQLAlchemy 2 / Alembic** API (`backend/`).
Production runs on **Neon PostgreSQL** and deploys to **Render** via a multi-stage Docker build serving the compiled SPA and API from one container.

## Directory Map

```text
Scentice/
├── backend/
│   ├── main.py                # FastAPI app, middleware (CORS, CSP, body cap), SPA routes
│   ├── database.py            # SQLAlchemy 2 engine (SQLite dev / PostgreSQL pool prod)
│   ├── models.py              # 13 ORM models (Collection, Perfume, Order, Coupon, CMS, etc.)
│   ├── schemas.py             # Pydantic v2 request/response schemas & validators
│   ├── security.py            # Fernet PII crypto, PBKDF2, nh3, SlowAPI, PROVINCE_CITY_MAP
│   ├── seed.py                # Idempotent dev seeder (catalog, collections, CMS defaults)
│   ├── entrypoint.sh          # Container startup: alembic upgrade head -> Uvicorn
│   ├── alembic/
│   │   ├── env.py             # Wired to DATABASE_URL (NullPool); imports all 13 models
│   │   └── versions/          # 0001_initial_schema, 0002_add_perfume_description, 0003_dedup_and_messages
│   └── routes/
│       ├── perfumes.py        # Catalog, search, related, schema JSON-LD, reviews, coupons, provinces
│       ├── orders.py          # Transactional checkout (row locks, dedup), verify, shipping-info
│       ├── admin.py           # HttpOnly cookie auth, PII decrypt, CRUD, orders, coupons, messages
│       ├── cms.py             # Layout resolver, component registry, admin-protected writes
│       └── contact.py         # POST /api/contact inquiry submission
├── frontend/
│   ├── vite.config.ts         # Dev proxy (/api, /static -> 127.0.0.1:8080, changeOrigin: false)
│   ├── tailwind.config.ts     # Dual-surface Obsidian/Ivory & Champagne Gold theme tokens
│   ├── components.json        # shadcn/ui config (@/ alias)
│   ├── images/                # Canonical product & editorial PNGs (/static/images/*)
│   └── src/
│       ├── App.tsx            # React Router routes + obscured VITE_ADMIN_PATH
│       ├── main.tsx           # React entry point
│       ├── index.css          # CSS variables for .surface-obsidian and .surface-ivory
│       ├── config/payment.ts  # WhatsApp concierge & support phone config
│       ├── context/CartContext.tsx
│       ├── lib/               # api.ts (apiFetch, safeUrl), metadata.ts, quizEngine.ts, utils.ts
│       ├── types/api.ts       # Shared TypeScript API contracts
│       ├── pages/             # Home, Collections, ProductDetail, Quiz, Checkout, TrackOrder,
│       │                      # About, Contact, Policies, Admin, NotFound
│       └── components/        # admin/ (8 tabs), cart/, catalog/, common/, layout/,
│                              # product/, quiz/, storefront/, ui/ (shadcn primitives)
├── tests/
│   ├── integration/test_suite.py  # Primary pytest/unittest FastAPI TestClient suite
│   ├── security/security_test.py  # XSS, tampering, encryption, rate-limit checks
│   ├── e2e/                       # CMS & Playwright frontend E2E tests
│   ├── stress/                    # Concurrency & adversarial stress suites
│   └── run_all_tests.py           # Multi-suite orchestrator
├── Dockerfile                 # Multi-stage Node 20 -> Python 3.12 non-root runtime
├── docker-compose.yml         # Local PostgreSQL 16 + web stack
└── requirements.txt           # Pinned Python backend dependencies
```

## Key Commands

Run from repo root unless a subdirectory is shown (PowerShell: use `;` instead of `&&` on Windows PS 5.1):

- **Backend dev server (`:8080`)**:
  `cd backend && uvicorn main:app --host 127.0.0.1 --port 8080 --reload`
- **Frontend dev server (`:5173`, proxies `/api` & `/static` to `:8080`)**:
  `cd frontend && npm run dev`
- **Frontend typecheck + production build (`frontend/dist`)**:
  `cd frontend && npm run build`
- **Backend integration tests (`pytest`)**:
  `pytest tests/integration/test_suite.py -v`
- **Full multi-suite test runner** (needs Playwright & requests):
  `python tests/run_all_tests.py`
- **Alembic migrations**:
  `cd backend && alembic upgrade head`
  `cd backend && alembic heads`
  `cd backend && alembic revision -m "<slug>"`

## Core Project Invariants

- **Order source of truth**: Neon PostgreSQL / Admin Panel is authoritative over WhatsApp messages. Both `COD` and `WHATSAPP_ONLINE` commit via `POST /api/orders` first; WhatsApp is a post-order concierge handoff only.
- **Currency & localization**: Prices in `PKR` (`formatPKR`). Flat shipping `PKR 200`, free at `PKR 5,000`. Pakistani mobile format `03XXXXXXXXX` (`^03[0-9]{9}$`). Cascading 7-region `PROVINCE_CITY_MAP`. Max `10` bottles per order. Order refs `SCT-KHI-<10-HEX>`. UTC timestamps formatted in `en-PK`.
- **Obscured admin route**: Configured via `VITE_ADMIN_PATH` (frontend) and `ADMIN_SPA_PATH` (backend), defaulting to `/scentice-ops-7x9k`. Keep them in sync; never link the admin route in public header, footer, or `sitemap.xml`.
- **Server-side pricing & zero leakage**: Backend recomputes all subtotals, shipping, and coupon discounts from DB rows. Public catalog responses expose `in_stock: bool` only (never `stock_quantity`).
- **Secrets hygiene**: Never commit `.env` files, `*.db` SQLite databases, or `scentice_test.db`.
- **Docs hygiene**: Do not read or scan `docs/` unless explicitly referenced; `docs/DESIGN.md` is a reference spec and `docs/archive/` is historical.

## Modular Rules & Skills

- `.agents/rules/frontend-ui.md` (`frontend/**/*`) — dual-surface design system, shadcn/ui, admin routing, checkout UI.
- `.agents/rules/backend-api.md` (`backend/**/*, tests/**/*`) — FastAPI layout, SQLAlchemy/Alembic, stock hiding, pytest.
- `.agents/rules/security-guardrails.md` (model decision) — CSP, CORS, HttpOnly cookie auth, Fernet/PBKDF2, rate limits.
- `.agents/rules/deploy-render-neon.md` (model decision) — Dockerfile, Render env vars, Neon migration safety.
- `.agents/skills/pre-deploy-check/SKILL.md` — run before pushing to Render.
