# Scentice — Luxury Pakistani Perfume House

> *Every Scent Tells A Story*

Scentice is a production-ready, full-stack luxury e-commerce platform tailored for the Pakistani fragrance market. Built with a **React + TypeScript + Vite + Tailwind CSS + shadcn/ui** storefront and a security-hardened **FastAPI + SQLAlchemy + Alembic** backend, it pairs modernized editorial craftsmanship with localized Pakistani Cash on Delivery checkout, WhatsApp online payment concierge, encrypted customer PII storage, transactional inventory locking, and a schema-driven headless CMS.

---

## 1. Overview & Brand Positioning

Scentice uses a **Modernized Dual-Surface Luxury Architecture** designed around dramatic fragrance discovery and crisp daylight utility:

| Surface | Routes | Palette Tokens | Purpose |
| :--- | :--- | :--- | :--- |
| **Obsidian Dark** | `/`, `/collections`, `/quiz`, `/about`, Slide-Over Cart Drawer, Global Header & Footer | `#070709` canvas, `#0E0E12` surface, `#141419` cards, `#F5F2EB` ivory text, `#D4AF37` Champagne Gold | Sensory atmosphere, editorial fragrance discovery, and visual storytelling |
| **Warm Editorial Ivory** | `/product/:id`, `/checkout`, `/track-order`, `/contact`, `/policies`, `/admin` | `#FAF8F5` parchment, `#F5F2EB` surface, `#FFFFFF` inputs, `#1C1917` espresso ink, `#9A7414` / `#D4AF37` gold | Daylight readability for olfactory pyramids, checkout forms, tracking timelines, and admin tables |

- **Typography**: `Cormorant Garamond` / `Playfair Display` serif headings, `Inter` sans-serif UI & micro-labels, and monospace formatting for order references (`SCT-KHI-...`) and tabular pricing.
- **Modernized Luxury Geometry**: Soft rounded cards, modals, and buttons (`rounded-2xl` / `rounded-xl` / `rounded-full` pills) framed by subtle `1px` champagne and stone hairline borders, dark photography scrims, and restrained gold accents.

---

## 2. Key Features

### Storefront (`/`)
- **Atmospheric Hero & Lineup**: Full-bleed hero showcase, scent-family quick filter tabs (`All`, `Woody`, `Floral`, `Spicy`, `Citrus`), and dark hairline product cards with hover studio image swaps and direct **Add to Cart** actions.
- **Curated Scent Duos & Trios**: Multi-bottle pairing sets (*The Floral Oasis Duo*, *The Fresh Ascent Trio*, *The Noir Trilogy*, *The Warm Luxury Trio*) adding real constituent `perfume_id` items at exact server PKR prices while enforcing the 10-bottle order cap.
- **Scent Finder Banner, Editorial Lineup Strip & Brand Story**: Quiz callout, full-width collection lineup banner, and brand story chapters, paired with an **icon-only WhatsApp concierge button** in the global footer.

### Faceted Catalog & Collections (`/collections`)
- **Editorial Image-Forward Collection Cards**: Full-bleed `4:5` dark-scrim photography cards (`All Collections`, *The Noir Series*, *The Floral Oasis*, *The Fresh Ascent*) with floating series badges, gold active ring states, and one-click collection filtering.
- **Search, Facets & Sorting**: 300ms debounced search (`GET /api/perfumes/search`), server-backed filters (`scent_group`, `intensity`, `collection_id`, `min_price`, `max_price`), client-side refinement facets (performance tier, season, in-stock only), and multi-mode sorting (`Featured`, `Price: Low to High`, `Price: High to Low`, `Top Rated`, `Name: A–Z`, `Newest`).

### Product Detail Page (`/product/:id` & `/product?id=:id`)
- **4:5 Interactive Gallery**: Primary bottle photography with thumbnail switcher (`image_url`, `image_url_2`, `image_url_3`).
- **Database-Backed Fragrance Descriptions**: Rich editorial perfume copy stored in the `perfumes.description` column and editable directly from Admin Inventory.
- **3-Tier Olfactory Pyramid**: Structured Top, Heart, and Base note breakdown with timing descriptors.
- **Performance Matrix**: `1–10` progress bars for **Longevity** and **Sillage**, paired with **Season** and **Occasion** tiles.
- **Customer Impressions**: Aggregate star rating, paginated review feed, and live review submission (`POST /api/perfumes/{id}/reviews`).
- **Frequently Bought Together & Related Creations**: Complementary scent duo 1-click **Add to Cart** widget, up to 4 related fragrances (`GET /api/perfumes/{id}/related`), sticky mobile **Add to Cart** bar, and Schema.org Product JSON-LD (`GET /api/perfumes/{id}/schema`).

### 4-Step Scent Finder Quiz (`/quiz`)
- Interactive diagnostic ritual across **Occasion**, **Olfactory Mood**, **Pakistani Climate / Season**, and **Projection & Intensity**.
- Scores the live catalog to present a **Primary Signature Match** (full note pyramid, performance summary, direct **Add to Cart** & PDP link) alongside **2 Complementary Recommendations**.

### Dual-Pane Cart Drawer
- **Desktop Dual-Pane Layout**: `220px` vertical cross-sell rail (*"You May Also Pair"*) beside a `440px` main cart pane (collapses to a single scrollable sheet on mobile).
- **PKR 5,000 Free Shipping Bar**: Live progress tracker synced with `GET /api/shipping-info` (`PKR 200` standard nationwide shipping below threshold).
- **Promo Code Preview & Guardrails**: Real-time coupon validation (`POST /api/coupons/validate`), quantity steppers enforcing available `stock_quantity` and the **10-bottle per-order cap**, and `scentice_cart` `localStorage` persistence for non-sensitive product IDs/quantities only.

### Localized Pakistani Checkout (`/checkout`) & Dedicated Order Tracking (`/track-order`)
- **Pakistani Form Validation**: `03XXXXXXXXX` (`^03[0-9]{9}$`) mobile number validation and cascading **Province → City** dropdowns across 7 Pakistani regions (`GET /api/provinces`).
- **Payments**: Supports **Cash on Delivery (`COD`)** directly at checkout (with server-recalculated subtotals, shipping, and coupon discounts) alongside **Online Payment via WhatsApp Concierge**, which opens a pre-filled WhatsApp chat with the Scentice team.
- **Dedicated Order Tracking (`/track-order`)**: Standalone tracking page (not embedded inline on `/`) generating high-entropy references (`SCT-KHI-XXXXXXXXXX`) with `?ref=` prefill and manual lookup (`GET /api/orders/verify/{reference_id}`) on a 4-stage timeline (`Pending_Verify` → `Verified` → `Shipped` → `Delivered`, plus `Cancelled`).

### 7-Module Admin Studio Console (`/admin`)
Accessible strictly via the direct `/admin` URL (intentionally omitted from public header and footer navigation) and protected by `HttpOnly` session cookies (`GET /api/admin/me`, `POST /api/admin/login`, `POST /api/admin/logout`):
1. **Overview**: Real-time KPI telemetry (`Total Sales PKR`, `Orders`, `Pending Verifications`, `Perfumes`, `Collections`) and quick navigation.
2. **Orders**: Searchable/filterable order queue, slide-over detail sheet displaying decrypted customer `phone` and `address`, status workflow updates, and order deletion.
3. **Perfumes & Stock**: Full catalog CRUD with database-backed `description` editor, scent family, concentration, PKR pricing, olfactory notes, `1–10` longevity/sillage sliders, stock quantities, and image selection.
4. **Collections**: Create, edit, and delete fragrance collections.
5. **Coupons**: Create and delete `percentage` or `fixed` PKR promo codes with minimum order thresholds and redemption caps (`current_uses / max_uses`).
6. **Review Moderation**: Inspect customer ratings/comments per fragrance and delete inappropriate or spam reviews.
7. **CMS & Pages**: Schema-driven route layout configurator (`POST /api/layout`, `PUT /api/layout`) and structured JSON editors for `about`, `contact`, and `policies` (`PUT /api/admin/pages/{page_key}`).

---

## 3. Security & Production Architecture

| Control | Implementation |
| :--- | :--- |
| **AES-256 PII Encryption** | Customer `phone` and `address` fields are encrypted via Fernet (`cryptography`) in `backend/security.py` before database persistence and decrypted strictly inside admin-authenticated routes. |
| **PBKDF2-SHA256 Password Hashing** | Admin credentials use PBKDF2-HMAC-SHA256 (`600,000` iterations, random 32-byte salt) with constant-time `secrets.compare_digest` verification. |
| **`HttpOnly` Cookie Admin Auth** | `POST /api/admin/login` issues an HMAC-SHA256 signed token inside the `scentice_admin_session` cookie (`HttpOnly`, `SameSite=Lax`, `Secure` in production, 2-hour TTL). Zero `localStorage` tokens or `Authorization: Bearer` headers. |
| **Admin-Protected CMS Endpoints** | `POST /api/layout`, `PUT /api/layout`, and `PUT /api/admin/pages/{page_key}` enforce `Depends(require_admin)` and recursively sanitize layout strings before atomic DB commits. |
| **Transactional Row-Level Stock Locking** | `POST /api/orders` locks requested `Perfume` rows in deterministic sorted ID order via `.with_for_update()` (and locks active `Coupon` rows), recomputes all prices server-side, enforces `ck_perfumes_stock_non_negative`, and rolls back on any failure. |
| **SlowAPI Rate Limiting & Body Cap** | Endpoint-specific rate limits (`5/min` orders & reviews, `10/min` order verification & coupon validation, `30/min` catalog/search, `20/min` shipping info, `100/min` admin login) plus a `1 MB` request body limit middleware. |
| **Strict Security Headers & Hardening** | Responses include `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store` on `/api/*`, `HSTS` in production, and disabled `/docs`, `/redoc`, and `/openapi.json` when `SCENTICE_ENV=production`. |
| **XSS & Frontend Hygiene** | Server-side HTML stripping via `nh3` (`sanitize_input`), zero `innerHTML` or `dangerouslySetInnerHTML` across React components, JSON-LD injected via `textContent`, and strict URL protocol validation (`safeUrl`) for links and Google Maps embeds. |

---

## 4. Tech Stack & Project Structure

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, React Router 7, Tailwind CSS 3, shadcn/ui (Radix UI primitives), Lucide React |
| **Backend** | FastAPI, Uvicorn, SQLAlchemy 2, Pydantic 2, Alembic, SlowAPI, `cryptography` (Fernet), `nh3` |
| **Database** | PostgreSQL 16 (production / Docker), SQLite (local development & isolated testing) |
| **Testing** | `pytest` / `unittest`, FastAPI `TestClient` (`httpx`), Playwright E2E, security & stress suites |

```text
Scentice/
├── backend/
│   ├── alembic/
│   │   ├── versions/
│   │   │   ├── 0001_initial_schema.py          # Initial 12-table PostgreSQL/SQLite migration
│   │   │   └── 0002_add_perfume_description.py # Adds nullable perfumes.description column
│   │   ├── env.py                              # Alembic environment wired to DATABASE_URL
│   │   └── script.py.mako
│   ├── routes/
│   │   ├── admin.py                            # HttpOnly cookie auth, orders (PII decrypt), CRUD, coupons, reviews
│   │   ├── cms.py                              # Layout resolver, component registry, admin-protected layout writes
│   │   ├── orders.py                           # Transactional COD checkout, row locking, order tracking, shipping info
│   │   └── perfumes.py                         # Catalog filters, search, related scents, JSON-LD, reviews, coupons
│   ├── .env.example                            # Backend environment template
│   ├── alembic.ini                             # Alembic configuration
│   ├── database.py                             # SQLAlchemy engine (SQLite dev / PostgreSQL pool in prod)
│   ├── entrypoint.sh                           # Runs `alembic upgrade head` then starts Uvicorn
│   ├── main.py                                 # FastAPI app, security middleware, API mounts, SPA serving
│   ├── models.py                               # 12 SQLAlchemy ORM models (including Perfume.description)
│   ├── schemas.py                              # Pydantic request/response schemas & validators
│   ├── security.py                             # Fernet PII crypto, PBKDF2 hashing, nh3 sanitization, SlowAPI limiter
│   └── seed.py                                 # Idempotent development seeder (catalog, collections, CMS defaults)
├── frontend/
│   ├── images/                                 # Canonical product & editorial PNG assets (/static/images/*)
│   ├── public/
│   │   └── _redirects                          # SPA fallback rule for static hosts
│   ├── src/
│   │   ├── components/
│   │   │   ├── admin/                          # 7 Admin Studio modules (Overview, Orders, Inventory, etc.)
│   │   │   ├── cart/                           # Dual-pane CartDrawer
│   │   │   ├── catalog/                        # Editorial CollectionStrip, CatalogFacetPanel, MobileFilterSheet
│   │   │   ├── common/                         # ProductCard, ToastViewport
│   │   │   ├── layout/                         # AnnouncementBar, SiteHeader, MobileDrawer, SearchModal, SiteFooter
│   │   │   ├── product/                        # Gallery, OlfactoryPyramid, PerformanceMatrix, Reviews, Duos, Related
│   │   │   ├── quiz/                           # QuizOptionCard, QuizRecommendation
│   │   │   ├── storefront/                     # Hero, CollectionGrid, CuratedDuos, QuizBanner, Story
│   │   │   └── ui/                             # shadcn/ui Radix primitives
│   │   ├── config/                             # WhatsApp concierge & support config (payment.ts)
│   │   ├── context/                            # CartContext (cart state, shipping progress, stock/10-bottle caps)
│   │   ├── lib/                                # Typed API client (api.ts), metadata, quizEngine, utils
│   │   ├── pages/                              # Route views (Home, Collections, ProductDetail, Quiz, Checkout, TrackOrder, Admin, etc.)
│   │   ├── types/                              # TypeScript API contracts (api.ts)
│   │   ├── App.tsx                             # React Router & global app shell
│   │   ├── index.css                           # Dual-surface CSS tokens & Tailwind base
│   │   └── main.tsx                            # React entry point
│   ├── .env.example                            # Frontend Vite environment template
│   ├── components.json                         # shadcn/ui configuration
│   ├── index.html                              # Vite HTML entry
│   ├── package.json                            # Frontend dependencies & scripts
│   ├── postcss.config.js
│   ├── tailwind.config.ts                      # Obsidian, Ivory, and Champagne Gold theme tokens
│   ├── tsconfig.json
│   ├── vercel.json                             # Vercel SPA rewrite rules
│   └── vite.config.ts                          # Dev proxy (/api, /static -> 127.0.0.1:8080)
├── tests/
│   ├── e2e/                                    # CMS & Playwright frontend E2E tests
│   ├── integration/                            # Backend API, security, and DB integration test suite
│   ├── security/                               # XSS, price tampering, encryption, and rate-limit tests
│   ├── stress/                                 # Concurrency and adversarial stress suites
│   └── run_all_tests.py                        # Unified test orchestrator
├── DESIGN.md                                   # Dual-surface design tokens, page blueprints & API contracts
├── Dockerfile                                  # Multi-stage Node 20 + Python 3.12 production container
├── docker-compose.yml                          # PostgreSQL 16 + Scentice web service stack
└── requirements.txt                            # Python backend dependencies
```

---

## 5. Local Development Setup (Windows & macOS/Linux)

### Prerequisites
- **Python 3.12+**
- **Node.js 20+ & npm**

### Step 1: Create Python Virtual Environment & Install Dependencies

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### Step 2: Configure Environment Files

Copy the example environment templates:

**Windows (PowerShell):**
```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

**macOS / Linux:**
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Generate the required security values for `backend/.env` (run from `backend/` with `.venv` active):

```bash
cd backend
python -c "from cryptography.fernet import Fernet; print('ENCRYPTION_KEY=' + Fernet.generate_key().decode())"
python -c "import secrets; print('ADMIN_SECRET_KEY=' + secrets.token_hex(32))"
python -c "from security import hash_password; print('ADMIN_PASSWORD_HASH=' + hash_password('ChangeMeStrongPassword!'))"
```

Paste the generated `ENCRYPTION_KEY`, `ADMIN_SECRET_KEY`, and `ADMIN_PASSWORD_HASH` into `backend/.env`, along with `ADMIN_USERNAME=admin`. Keep `SCENTICE_ENV=development` and `DATABASE_URL=sqlite:///./scentice.db` for local development.

> [!NOTE]
> `frontend/.env` configures WhatsApp concierge and customer support contact details (`VITE_SUPPORT_WHATSAPP`, `VITE_SUPPORT_PHONE`).

### Step 3: Install Frontend Dependencies

```bash
cd frontend
npm install
```

### Step 4: Run in Development Mode (Hot Reload)

Run FastAPI and Vite in two separate terminals:

**Terminal 1 — FastAPI Backend (`http://127.0.0.1:8080`):**
```bash
cd backend
uvicorn main:app --host 127.0.0.1 --port 8080 --reload
```
On SQLite startup in `development` mode, FastAPI automatically creates tables (`init_db()`), ensures the `perfumes.description` column is present on existing local SQLite databases, and seeds the catalog, collections, reviews, and default CMS layouts (`seed_database()`).

**Terminal 2 — Vite Frontend (`http://localhost:5173`):**
```bash
cd frontend
npm run dev
```
Vite proxies `/api` and `/static` to `http://127.0.0.1:8080` (`changeOrigin: false`), keeping the `HttpOnly` admin session cookie same-origin on `http://localhost:5173`. Navigate directly to `http://localhost:5173/admin` to access the Admin Studio Console.

### Step 5: Build `frontend/dist` for FastAPI Single-Port SPA Serving

To serve the compiled React SPA directly from FastAPI on `http://127.0.0.1:8080`:

```bash
cd frontend
npm run build
```

Then start FastAPI from `backend/`:
```bash
cd backend
uvicorn main:app --host 127.0.0.1 --port 8080
```
When `frontend/dist/index.html` exists, FastAPI serves `/assets/*` and all SPA routes (`/`, `/collections`, `/product/:id`, `/quiz`, `/checkout`, `/track-order`, `/admin`, etc.) on port `8080`.

### Step 6: Running Tests

Install test runner dependencies inside `.venv` if not already present:
```bash
pip install pytest httpx
```

Run the backend integration & security unit suite with `pytest`:
```bash
pytest tests/integration/test_suite.py -v
```

To execute the full multi-suite orchestrator (integration, CMS E2E, Playwright UI/UX, security compliance, and stress tests — requires `playwright` & `requests` installed):
```bash
python tests/run_all_tests.py
```

---

## 6. Production & Docker Deployment

### Required Production Environment Variables (`backend/.env`)

When `SCENTICE_ENV=production`, the backend enforces PostgreSQL (`DATABASE_URL` cannot be SQLite or empty), disables `/docs` / `/redoc` / `/openapi.json`, enables `Strict-Transport-Security`, and marks the `scentice_admin_session` cookie as `Secure`.

| Variable | Description |
| :--- | :--- |
| `SCENTICE_ENV` | Must be set to `production` |
| `DATABASE_URL` | PostgreSQL connection string (e.g., `postgresql://user:password@host:5432/scentice`) |
| `ENCRYPTION_KEY` | 32-byte URL-safe base64 Fernet key for AES-256 PII encryption |
| `ADMIN_SECRET_KEY` | 64-character hex HMAC key for signing admin session cookies |
| `ADMIN_USERNAME` | Administrator login username |
| `ADMIN_PASSWORD_HASH` | PBKDF2-SHA256 `salt_hex:hash_hex` generated via `security.hash_password(...)` |
| `ALLOWED_ORIGINS` | Comma-separated production origin(s), e.g., `https://scentice.pk` |

### Launch with Docker / Cloud Deployments (Render & Railway)

`Dockerfile` runs a **multi-stage build** (`node:20-alpine` installs dependencies and compiles `frontend/dist`, then `python:3.12-slim` copies `frontend/images/` and `frontend/dist/`), so Render, Railway, and Docker Compose deployments build straight from GitHub without committing `frontend/dist/`:

```bash
docker compose up --build -d
```

What happens on container startup:
1. PostgreSQL (`postgres:16-alpine`) starts and passes its `pg_isready` health check.
2. `scentice-app` runs `backend/entrypoint.sh`, which executes **`alembic upgrade head`** to apply all database migrations (`0001_initial_schema` and `0002_add_perfume_description`).
3. Uvicorn launches `main:app` on `0.0.0.0:${PORT:-8080}` (respecting Render/Railway's dynamic `PORT` environment variable and `UVICORN_WORKERS`).
4. Container health is verified via `GET /api/health`.

### Running Alembic Migrations Manually

For bare-metal or managed PostgreSQL deployments outside Docker:

```bash
cd backend
alembic upgrade head
```

If deploying to a fresh production database and you want the initial sample catalog/CMS layouts seeded once, run `python seed.py` from `backend/` after `alembic upgrade head` (ensure `backend/.env` is configured first).
