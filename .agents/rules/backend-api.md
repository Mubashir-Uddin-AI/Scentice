---
trigger: glob
globs: "backend/**/*, tests/**/*"
---

# Backend API, Database & Testing Rules

## FastAPI Structure
- Mount feature routers under `/api` in `backend/main.py`: `routes/{perfumes,orders,admin,cms,contact}.py`.
- Keep Pydantic v2 request/response contracts and validators in `backend/schemas.py`.
- Keep SQLAlchemy 2 ORM models in `backend/models.py` (13 tables: `Collection`, `Perfume`, `Review`, `PageContent`, `Order`, `OrderItem`, `Coupon`, `Page`, `ComponentRegistry`, `PageComponent`, `NavigationLink`, `DesignToken`, `ContactMessage`).
- Reuse shared crypto, sanitization, validation, and SlowAPI `limiter` from `backend/security.py`.
- Inject DB sessions via `Depends(get_db)` and protect admin/CMS write endpoints via `Depends(require_admin)`.

## SQLAlchemy & Order Integrity
- Preserve `CheckConstraint("stock_quantity >= 0", name="ck_perfumes_stock_non_negative")` on `Perfume`.
- In `POST /api/orders`, lock `Perfume` rows in deterministic sorted ID order with `.with_for_update()` (and lock any applied `Coupon` row) inside a single transaction; roll back on every `HTTPException` or unexpected error.
- Recompute subtotals, shipping (`PKR 200`, free `>= PKR 5,000`), and discounts strictly server-side using `Decimal` math.
- Use SQL aggregation subqueries (like `_review_stats_subquery` in `routes/perfumes.py`) instead of lazy-loading `reviews` to avoid N+1 queries.
- Use `selectinload` when admin routes serialize nested relations (`perfumes.reviews`, `orders.items`).
- Always normalize `postgres://` to `postgresql://` in `backend/database.py`.

## Public Catalog Stock Hiding
- Public catalog endpoints (`GET /api/perfumes`, `/api/perfumes/search`, `/api/perfumes/{id}/related`) MUST return `PerfumeResponse`, which exposes `in_stock: bool` only.
- Never leak exact `stock_quantity` on public routes or error payloads intended for unauthenticated callers unless explicitly required by existing checkout stock messaging.
- Exact `stock_quantity` is strictly restricted to `AdminPerfumeResponse` on authenticated `/api/admin/perfumes` routes.

## Alembic Migration Conventions
- Keep all schema changes in `backend/alembic/versions/` with a single linear revision head (`alembic heads`).
- Guard schema operations with `inspect(bind)` (`has_table`, `get_columns`, `get_indexes`) so migrations remain idempotent across SQLite and PostgreSQL.
- Use `with op.batch_alter_table(...)` in `downgrade()` / column drops for SQLite compatibility.
- Register any new ORM model in `backend/alembic/env.py` so autogenerate and metadata checks see it.
- Keep `init_db()` / `seed_database()` strictly gated to local SQLite development inside `main.py` lifespan.

## Pytest & Testing Conventions
- Primary backend test command: `pytest tests/integration/test_suite.py -v`.
- Set `DATABASE_URL=sqlite:///./scentice_test.db`, `SCENTICE_ENV=testing`, and test secret env vars BEFORE importing `main` (`SCENTICE_ENV=testing` disables `init_db`, seeding, and SlowAPI rate limits).
- In `setUp`, clear `self.client.cookies`, call `admin_routes.reset_login_lockout()`, and reset tables for deterministic runs.
- Authenticate admin test requests by calling `POST /api/admin/login` (cookie-based `TestClient` session; never use `Authorization: Bearer`).
- Clean up `scentice_test.db` in teardown and never commit test DB files.
