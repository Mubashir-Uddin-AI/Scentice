# Scentice Frontend Rebuild — `DESIGN.md`

> **Scope:** Complete architectural, visual, and API integration blueprint for rebuilding `frontend/` in **React + TypeScript + Vite + Tailwind CSS + shadcn/ui**, wired to the hardened FastAPI backend in `backend/` without modifying backend contracts.

---

## 1. Visual Inspiration & Brand Direction

This design synthesizes layout ergonomics and visual craft from two reference points while keeping **100% original Scentice copy, original niche fragrance positioning, and existing Scentice imagery** in `frontend/images/`:

1. **Primary Visual Grammar (from `initioparfums.com` desktop 1440px & mobile 390px):**
   - Deep `#000000` / `#0B0B0D` editorial showcase canvases, sharp `0px–2px` architectural corners, `1px` low-opacity hairline dividers, minimalist uppercase micro-labels, split-button CTAs (`ADD TO BAG | PKR X,XXX`), dual-pane desktop slide-over cart drawer with a vertical cross-sell rail, and clean diamond/bar pagination on mobile carousels.
2. **Pakistani Catalog & High-Conversion Ergonomics (from `scentsnstories.pk` desktop 1440px & mobile 390px):**
   - Multi-facet fragrance filtering (`Scent Family`, `Concentration`, `Collection`, `Season`, `Longevity`, `Sillage`, `Price Range`), structured olfactory breakdowns (Top / Heart / Base notes + visual longevity/sillage meters), PKR free-shipping progress bar (`PKR 5,000` threshold), curated multi-bottle layering pairings, customer reviews summary + submission, Pakistani payment trust cues (`COD`, `EasyPaisa`, `JazzCash`, `IBFT`), and sticky mobile Add-to-Bag bar.
3. **Scentice Signature Dual-Surface Journey (Approved Direction):**
   - **Dark Obsidian Surfaces** (`Storefront /`, `Catalog /collections`, `Scent Quiz /quiz`, `Our Story /about`, `Slide-Over Cart Drawer`, and global `Header / Footer`): Dramatic luxury discovery and sensory atmosphere.
   - **Warm Editorial Ivory Surfaces** (`Product Detail /product/:id`, `Checkout /checkout`, `Order Tracking /track-order`, `Contact /contact`, `Policies /policies`, and `Admin Studio /admin`): High-contrast daylight reading clarity for olfactory pyramids, customer impressions, multi-field Pakistani address/payment forms, and administrative tables.

---

## 2. Design Token System

### 2.1 Color Palette Tokens

#### Obsidian Dark Surface (Storefront, Catalog, Quiz, Cart Drawer, About, Global Chrome)
| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--obsidian-bg` | `#070709` | Primary page canvas |
| `--obsidian-surface` | `#0E0E12` | Elevated panels, cart drawer, sticky header |
| `--obsidian-card` | `#141419` | Product cards, quiz option tiles, filter panels |
| `--obsidian-text` | `#F5F2EB` | Primary ivory headings and copy |
| `--obsidian-muted` | `#A19B91` | Secondary labels, note tags, captions |
| `--obsidian-border` | `rgba(212, 175, 55, 0.20)` | Subtle champagne hairline borders (`1px`) |
| `--obsidian-hairline` | `rgba(255, 255, 255, 0.12)` | Structural grid dividers |
| `--gold-primary` | `#D4AF37` | Champagne gold accents, active tabs, badges |
| `--gold-hover` | `#E3C35A` | Hover / focus state for gold CTAs |

#### Warm Editorial Ivory Surface (PDP, Checkout, Track Order, Contact, Policies, Admin)
| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--ivory-bg` | `#FAF8F5` | Primary warm parchment canvas |
| `--ivory-surface` | `#F5F2EB` | Cards, review panels, admin sidebar |
| `--ivory-elevated` | `#FFFFFF` | Form inputs, order summary cards, modals |
| `--ivory-ink` | `#1C1917` | Primary espresso ink headings & body |
| `--ivory-muted` | `#57534E` | Secondary descriptions, meta captions |
| `--ivory-border` | `#E5E0D8` | Crisp hairline borders (`1px`) |
| `--gold-ink` | `#9A7414` | Accessible dark-gold text on ivory backgrounds |
| `--gold-accent` | `#D4AF37` | Active borders, stars, progress indicators |

#### Semantic Tokens (Shared)
| Token | Value | Usage |
| :--- | :--- | :--- |
| `--status-success` | `#15803D` (ivory) / `#34D399` (obsidian) | Delivered, Verified, Valid Coupon, In Stock |
| `--status-warning` | `#B45309` (ivory) / `#FBBF24` (obsidian) | Pending Verification, Low Stock (`<= 5`) |
| `--status-error` | `#B91C1C` (ivory) / `#F87171` (obsidian) | Validation errors, Out of Stock, Cancelled |
| `--status-info` | `#1D4ED8` (ivory) / `#60A5FA` (obsidian) | Shipped status |

### 2.2 Typography Scale & Pairing
- **Display / Serif Headings:** `'Cormorant Garamond', 'Playfair Display', Georgia, serif`
  - Hero Display: `clamp(2.5rem, 5vw, 4.75rem)`, weight `400`, line-height `1.05`, tracking `-0.02em`
  - Section H2: `clamp(1.875rem, 3.2vw, 3rem)`, weight `400`, line-height `1.15`
  - Card / Panel H3: `1.375rem–1.75rem`, weight `500`
- **UI / Micro-Labels / Body:** `'Inter', system-ui, sans-serif`
  - Eyebrow / Micro-badge: `0.6875rem` (`11px`), uppercase, weight `600`, tracking `0.22em`
  - Nav Links & Buttons: `0.75rem` (`12px`), uppercase, weight `600`, tracking `0.18em`
  - Body Copy: `0.9375rem–1rem` (`15px–16px`), weight `400`, line-height `1.65`
  - Monospace Ref / TxID: `ui-monospace, SFMono-Regular, Menlo, monospace` (for `SCT-KHI-...`, IBAN, TxID)

### 2.3 Geometry, Spacing & Layering
- **Corner Radius:** Sharp architectural `0px` (`rounded-none`) on cards, primary CTAs, inputs, and gallery frames; `2px` maximum on subtle status pills and progress tracks.
- **Layout Grid:** Max width `1440px`, desktop horizontal padding `80px` (`lg:px-20`), tablet `32px`, mobile `20px` (`px-5`).
- **Z-Index Hierarchy (prevents mobile sticker/filter overlaps):**
  - `z-10`: Card badges (`scent_group`, stock status)
  - `z-30`: Sticky catalog filter bar & sticky PDP mobile bar
  - `z-40`: Global sticky header
  - `z-50`: Slide-over Cart Drawer, Mobile Navigation Drawer, Filter Sheet, Admin Detail Sheets
  - `z-60`: Toast notifications & Search modal

---

## 3. Information Architecture & Page Blueprints

### 3.1 Storefront & CMS Integration Strategy
- Dedicated React Router routes serve cleanly structured components:
  - `/` (Storefront)
  - `/collections` (Full Catalog + Faceted Filtering)
  - `/product/:id` and `/product?id=:id` (PDP — both supported for SEO/sitemap parity)
  - `/quiz` (Dedicated Interactive Scent Finder Ritual)
  - `/checkout` (Pakistani Localized Checkout)
  - `/track-order` (Order Reference Status & Timeline)
  - `/about`, `/contact`, `/policies` (Brand & Policy Pages)
  - `/admin` (Studio Console)
- **CMS Hydration:** Pages fetch copy, SEO metadata, navigation links, and active section toggles from `GET /api/layout?route=...` and `GET /api/pages/{key}`, while enforcing Scentice's Obsidian/Ivory Tailwind tokens in frontend code (preventing legacy `#FAF8F5` `design_tokens` from overriding the dark storefront).

### 3.2 Phase 1 Pages & Components

#### A. Global Chrome (Obsidian Dark)
- **Top Announcement Bar:** Displays free shipping rule fetched/aligned with `GET /api/shipping-info` (`Free Nationwide Delivery on Orders Above PKR 5,000`).
- **Sticky Header (`h-20`):**
  - Desktop (`1440px`): Brand wordmark left, 5 centered uppercase links (`Collection`, `Scent Quiz`, `Our Story`, `Track Order`, `Contact`), right utility group (`Search` modal trigger, `Bag` drawer trigger with count badge).
  - Mobile (`390px`): Hamburger drawer trigger left, centered `SCENTICE` wordmark, Search + Bag icons right. Mobile drawer shows dark frosted backdrop, navigation links, and quick Order Tracker / WhatsApp support links.
- **Footer:** 4-column desktop / stacked mobile layout with brand manifesto, navigation (`footer_quick_links`), policies (`footer_policies`), and Pakistani payment method badges (`Cash on Delivery`, `EasyPaisa`, `JazzCash`, `IBFT`).

#### B. Storefront (`/`) — Obsidian Dark
1. **Atmospheric Hero (`HERO`):** Full-bleed dark editorial framing using `/static/images/hero_banner.png` (or CMS `image_url`), gradient scrim, serif H1, dual crisp rectangular CTAs (`Explore Collection` → `/collections`, `Take Scent Quiz` → `/quiz`).
2. **Signature Lineup Showcase (`GRID`):** Scent-family quick tabs (`All`, `Woody`, `Floral`, `Spicy`, `Citrus`) + featured dark hairline product cards + CTA to `/collections`.
3. **Curated Scent Duos & Discovery Sets:** Dedicated editorial showcase using existing duo/trio photography (`/static/images/floral_duo.png`, `/static/images/fresh_trio.png`, `/static/images/noir_trilogy.png`, `/static/images/warm_luxury_trio.png`). Clicking **"Add Duo to Bag"** adds the real constituent `perfume_id` bottles to the cart at exact backend PKR prices (with transparent bottle breakdown & max-10 bottle validation).
4. **Scent Finder Banner (`QUIZ`):** Atmospheric dark-gold band (`/static/images/scent_quiz_bg.png`) linking to `/quiz`.
5. **Olfactory Collections Strip & Story (`BANNER` + `STORY`):** Interactive story chapters slider, brand metrics (`8 Signature Scents`, `50ml Bottles`, `24h+ Lasting`), and founder quote.
6. **Quick Order Lookup (`TRACK_ORDER`):** Inline reference tracker redirecting/displaying status via `GET /api/orders/verify/{reference_id}`.

#### C. Catalog & Collections (`/collections`) — Obsidian Dark
- **Top Collection Story Strip:** Cards for `The Noir Series`, `The Floral Oasis`, and `The Fresh Ascent` (`GET /api/collections`) allowing 1-click collection filtering.
- **Toolbar:** Active product count, live search input (debounced 300ms via `GET /api/perfumes/search?q=...`), Sort dropdown (`Featured`, `Price: Low to High` [`price_asc`], `Price: High to Low` [`price_desc`], `Top Rated` [client-side sort by `average_rating`], `Name: A–Z` [`name`], `Newest` [`newest`]), and Mobile `Filters` sheet button.
- **Collapsible Facet Filter Panel (Desktop Sidebar / Mobile Sheet):**
  - Scent Family (`Woody`, `Floral`, `Spicy`, `Citrus`) → server query `scent_group`
  - Concentration (`Eau de Parfum`, `Extrait de Parfum`) → server query `intensity`
  - Collection → server query `collection_id`
  - Price Range (PKR) → server query `min_price`, `max_price`
  - Client-side refinement facets: Performance Tier (`Longevity >= 9 Beast Mode`, `7–8 Long Lasting`), Season (`Winter Warm`, `All Year Round`, `Spring / Summer`), Availability (`In Stock Only`).
- **Dark Hairline Product Card:**
  - `4:5` image frame with hover swap to studio/lifestyle angle (`image_url_2` / `_studio.png`), top-left `scent_group` badge, out-of-stock overlay if `stock_quantity === 0`.
  - Centered serif title, uppercase `intensity` (`50ml` badge), star rating + review count (`average_rating`, `reviews_count`), compact 3-note line (`Top • Heart • Base`), and Initio-style split button (`ADD TO BAG | PKR 3,500`).
  - Responsive Grid: `grid-cols-2 lg:grid-cols-3` (`2-col` on `390px` mobile, `3-col` on `1440px` desktop).

#### D. Product Detail Page (`/product/:id` & `/product?id=:id`) — Warm Editorial Ivory
- **Left Column (`lg:col-span-7`):**
  - `4:5` interactive gallery + 3 square thumbnails (`image_url`, plus `image_url_2`/`_studio.png` and `image_url_3`/`_lifestyle.png` fallbacks).
  - **"The Olfactory Journey"** editorial card using **original Scentice positioning** (zero third-party designer brand references).
  - **Structured Olfactory Pyramid:** 3-tier breakdown (`Top Note`, `Heart Note`, `Base Note`) with clear note pills.
  - **Customer Impressions (`GET /api/perfumes/{id}/reviews` & `POST /api/perfumes/{id}/reviews`):** Average score, expandable list, and live review form (`customer_name`, `rating` 1–5, `comment`).
- **Right Column (`lg:col-span-5`):**
  - Collection eyebrow, serif H1, original olfactory subtitle (e.g., `"Smoked Saffron & Agarwood Accord"`), rating summary anchor, `PKR X,XXX` + canonical `50ml` bottle pill + stock badge (`In Stock` / `Low Stock` / `Out of Stock`).
  - **Performance Matrix:** Visual `1–10` progress bars for **Longevity** (`Beast Mode 12h+` / `Long Lasting 8–12h`) and **Sillage** (`Heavy Projection` / `Strong Sillage`), plus **Season** & **Occasion** tiles.
  - Primary split CTA (`ADD TO BAG | PKR X,XXX`) + **Mobile Sticky Bottom Bar** (`390px`) with price and Add-to-Bag button.
  - **Frequently Bought Together (Scent Duo Widget):** Pairs current perfume with a complementary scent from `GET /api/perfumes/{id}/related`, showing combined exact PKR price and 1-click **"Add Duo to Bag"**.
- **Related Creations Grid:** 4-column (`2-col` mobile) carousel/grid from `GET /api/perfumes/{id}/related`.
- **SEO JSON-LD:** Safely fetched from `GET /api/perfumes/{id}/schema` and applied via `script.textContent = JSON.stringify(schema)` (never `innerHTML`).

#### E. Scent Finder Quiz (`/quiz`) — Obsidian Dark
- Dedicated `/quiz` interactive ritual (4 steps with animated progress bar & back navigation):
  1. **Occasion:** `Daily & Brunch`, `Executive / Office`, `Evening Gala & Dates`, `Festive & Formal`
  2. **Olfactory Mood:** `Fresh Citrus & Marine`, `Luminous Florals & Rose`, `Warm Spices & Leather`, `Deep Oud & Woods`
  3. **Pakistani Climate / Season:** `Summer Heat (Lahore / Karachi)`, `Mild Transition (Spring / Autumn)`, `Winter Evenings`, `Year-Round Signature`
  4. **Projection & Intensity:** `Intimate & Subtle`, `Balanced Trail (EDP)`, `Commanding Room-Filler (Extrait)`
- **Result View:** Displays **Primary Signature Match** (with full note pyramid, longevity/sillage summary, `Add to Bag`, `Explore Detail`) plus **2 Complementary Recommendations** for layering or discovery.

---

### 3.3 Phase 2 Pages & Components

#### F. Slide-Over Cart Drawer — Obsidian Dark
- **Desktop (`1440px`) Dual-Pane Architecture (Initio-inspired):**
  - Left vertical cross-sell rail (`220px` wide): `"You May Also Pair"` showing 2–3 complementary fragrances not currently in the bag with 1-click `+ Add`.
  - Right main bag pane (`440px` wide): Item count diamond badge (`◆`), **Free Shipping Progress Bar** toward `PKR 5,000` (from `GET /api/shipping-info`), cart items with `4:5` thumbnail, quantity `- / +` steppers (enforcing backend cap of **10 bottles total per order** and available `stock_quantity`), line totals, optional **Promo Code preview** (`POST /api/coupons/validate`), subtotal/shipping summary, and full-width gold `PROCEED TO CHECKOUT` button routing to `/checkout`.
- **Mobile (`390px`):** Collapses cleanly to a single vertical scrollable sheet with pinned subtotal + `PROCEED TO CHECKOUT` footer and horizontal compact cross-sell strip.
- **Storage Rule:** Cart items are non-sensitive product IDs/quantities persisted in `scentice_cart` (`localStorage`); **never** store admin auth, PII, or payment details in `localStorage`.

#### G. Pakistani Checkout (`/checkout`) — Warm Editorial Ivory
- Redirects gracefully with a prompt if bag is empty.
- **Left Column — Delivery & Payment Form:**
  1. **Contact & Delivery:**
     - `Customer Name` (`2–100` chars)
     - `Pakistani Mobile` (`03XXXXXXXXX`, strict 11-digit pattern `^03[0-9]{9}$` with live helper formatting feedback)
     - `Province` dropdown populated from `GET /api/provinces` (7 regions)
     - `City` cascading dropdown populated from selected province
     - `Complete Street Address` (`5–500` chars)
  2. **Payment Method (`COD | EasyPaisa | JazzCash | IBFT`):**
     - `COD`: Cash on Delivery (voice verification note)
     - `EasyPaisa` / `JazzCash`: Reveals wallet instructions (`Account Name: Scentice`, `0316-1744253` with copy button) and **required** `Transaction ID (TxID)` input
     - `IBFT`: Reveals Meezan Bank IBAN details (`PK36MEZN0001234567890123`) with copy button and optional TxID/reference input
- **Right Column — Order Summary & Coupon:**
  - Bottle list + quantities (verifies `<= 10` bottles total), Subtotal, Shipping (`FREE` if subtotal `>= PKR 5,000` else `PKR 200`), interactive **Promo Code** input (`POST /api/coupons/validate`), Discount row, and Final Total.
  - Submit button calls `POST /api/orders` sending `{ customer_name, phone, province, city, address, payment_method, payment_txid, discount_code, items: [{ perfume_id, qty }] }`.
- **Confirmation State:** Clears cart, displays highlighted `SCT-KHI-XXXXXXXXXX` order reference with copy-to-clipboard button, order summary, and direct **"Track Order Status"** link (`/track-order?ref=...`).

#### H. Order Tracking (`/track-order`) — Warm Editorial Ivory
- Supports `?ref=SCT-KHI-...` URL prefill or manual search form calling `GET /api/orders/verify/{reference_id}`.
- Renders a 4-stage visual progression timeline (`Pending_Verify` → `Verified` → `Shipped` → `Delivered`, or dedicated `Cancelled` state) along with payment method badge, total payable PKR, item count, and formatted placement timestamp.

#### I. Editorial Info Routes (`/about`, `/contact`, `/policies`)
- `/about` (Obsidian Dark): Hydrated from `GET /api/layout?route=/about` and `GET /api/pages/about` (brand story, stats, chapter highlights).
- `/contact` (Warm Ivory): Hydrated from `GET /api/pages/contact` (Lahore showroom address, timings, phone, WhatsApp, Instagram, email, and strictly HTTPS-validated Google Maps embed).
- `/policies` (Warm Ivory): Hydrated from `GET /api/pages/policies` (tabbed Shipping, Exchange & Returns, and Privacy/AES-256 encryption assurances).

#### J. Admin Studio Console (`/admin`) — Warm Editorial Ivory
- **Session Auth (`HttpOnly` Cookie Only):**
  - On load, calls `GET /api/admin/me` with `credentials: "include"`.
  - If `401`, renders clean Ivory Login gate calling `POST /api/admin/login` with `credentials: "include"`.
  - Logout calls `POST /api/admin/logout` with `credentials: "include"`.
  - **Zero `localStorage` tokens, zero `Authorization: Bearer` headers anywhere.**
  - Any `401` response on admin API calls gracefully returns to the login gate with a session-expired toast.
- **7 Complete Modules:**
  1. **Overview Dashboard (`GET /api/admin/dashboard`):** KPI cards (`Total Sales PKR`, `Total Orders`, `Pending Verifications`, `Active Perfumes`, `Collections`) + quick pending-orders review queue.
  2. **Orders Manager (`GET /api/admin/orders`, `PUT /api/admin/orders/{id}/status`, `DELETE /api/admin/orders/{id}`):** Filterable table by status/search, slide-over detail sheet showing decrypted `phone`, `address`, `province`, `city`, `payment_method`, `payment_txid`, ordered items, status selector (`Pending_Verify`, `Verified`, `Shipped`, `Delivered`, `Cancelled`), and delete confirmation dialog.
  3. **Perfumes & Inventory (`GET/POST/PUT/DELETE /api/admin/perfumes`):** Table with stock badges, create/edit modal with local image selector (all `/static/images/*` assets) or custom URL, scent group, intensity, price PKR, top/heart/base notes, longevity/sillage `1–10` sliders, `stock_quantity`, `collection_id`, normalizing empty optional `image_url_2`/`image_url_3` to `null` (avoiding Pydantic `min_length=2` 422 errors).
  4. **Collections Manager (`GET/POST/PUT/DELETE /api/admin/collections`):** Create, edit, and delete collections.
  5. **Coupons Manager (`GET/POST/DELETE /api/admin/coupons`):** View active/exhausted/expired promo codes (`current_uses / max_uses`), create percentage or fixed PKR coupons with minimum order thresholds, and delete coupons.
  6. **Review Moderation (`GET /api/perfumes/{id}/reviews`, `DELETE /api/admin/reviews/{id}`):** Select perfume to inspect all customer ratings/comments and remove spam/inappropriate reviews.
  7. **Site Content & CMS Layout (`GET /api/cms/components`, `GET/POST /api/layout`, `GET /api/pages/{key}`, `PUT /api/admin/pages/{key}`):** Visual schema-driven component configurator for routes (`/`, `/about`, `/contact`, `/policies`, `/collections`) plus structured editors for `about`, `contact`, and `policies` JSON content.

---

## 4. Exact FastAPI Endpoint & Payload Contract Map

### 4.1 Public Catalog, Discovery & Content APIs (`backend/routes/perfumes.py`, `cms.py`)
| Method & Path | Rate Limit | Query / Path / Body | Response Shape |
| :--- | :--- | :--- | :--- |
| `GET /api/perfumes` | `30/min` | Query: `scent_group`, `intensity`, `collection_id`, `min_price`, `max_price`, `sort_by` (`price_asc\|price_desc\|name\|newest`), `page`, `limit` | `PerfumeResponse[]`: `{ id, name, scent_group, intensity, price_pkr, top_note, heart_note, base_note, image_url, image_url_2, image_url_3, longevity_rating, sillage_rating, stock_quantity, collection_id, average_rating, reviews_count }` |
| `GET /api/perfumes/search` | `30/min` | Query: `q` (`1–100` chars) | `PerfumeResponse[]` |
| `GET /api/perfumes/{id}/related` | default | Path: `id: int` | `PerfumeResponse[]` (up to 4 items) |
| `GET /api/perfumes/{id}/schema` | default | Path: `id: int` | Schema.org Product JSON-LD object |
| `GET /api/perfumes/{id}/reviews` | default | Path: `id: int` | `ReviewResponse[]`: `{ id, perfume_id, customer_name, rating, comment, created_at }` |
| `POST /api/perfumes/{id}/reviews` | `5/min` | Body: `{ customer_name (2..100), rating (1..5), comment (5..1000) }` | `ReviewResponse` |
| `GET /api/collections` | default | — | `{ id, name, description, image_url }[]` |
| `GET /api/pages/{page_key}` | default | Path: `about \| contact \| policies` | `{ page_key, title, content_json }` |
| `GET /api/layout` | default | Query: `route` (e.g. `/`) | `{ page, components: [{ id, name, sort_order, content }], navigation, navigation_grouped, design_tokens }` |
| `GET /api/cms/components` | default | — | `[{ name, description, schema, schema_json }]` |
| `POST /api/coupons/validate` | `10/min` | Body: `{ code: string, subtotal: number (>0) }` | `{ valid, code, discount_type, discount_value, discount_amount, message }` |
| `GET /api/provinces` | default | — | `Record<string, string[]>` (7 Pakistani provinces/territories → cities) |

### 4.2 Orders & Shipping APIs (`backend/routes/orders.py`)
| Method & Path | Rate Limit | Body / Path | Response Shape |
| :--- | :--- | :--- | :--- |
| `GET /api/shipping-info` | `20/min` | — | `{ shipping_fee: 200, free_shipping_threshold: 5000, currency: "PKR" }` |
| `POST /api/orders` | `5/min` | Body (`OrderCreate`): `{ customer_name (2..100), phone (^03[0-9]{9}$), province, city, address (5..500), payment_method (COD\|EasyPaisa\|JazzCash\|IBFT), payment_txid (required if EasyPaisa\|JazzCash), discount_code?, items: [{ perfume_id (>0), qty (1..10) }] (sum <= 10) }` | `{ order_ref, customer_name, total_payable, discount_amount, payment_method, status, items_count, message }` |
| `GET /api/orders/verify/{reference_id}` | `10/min` | Path: `reference_id` | `{ order_ref, status, payment_method, total_payable, created_at, items_count }` |

### 4.3 Admin Auth & CRUD APIs (`backend/routes/admin.py`, `cms.py`)
All protected admin calls MUST send `credentials: "include"` (`scentice_admin_session` HttpOnly cookie).

| Method & Path | Payload | Response |
| :--- | :--- | :--- |
| `POST /api/admin/login` | `{ username, password }` | Sets `scentice_admin_session` HttpOnly cookie; returns `{ message, username }` |
| `POST /api/admin/logout` | — | Clears `scentice_admin_session` cookie |
| `GET /api/admin/me` | — | `{ authenticated: true, username, expires_at }` or `401` |
| `GET /api/admin/dashboard` | — | `{ perfumes_count, collections_count, orders_count, pending_verifications, total_sales_pkr }` |
| `GET /api/admin/perfumes` | — | `Perfume[]` |
| `POST /api/admin/perfumes` | `PerfumeAdminCreate`: `{ name, scent_group, intensity, price_pkr (>0), top_note, heart_note, base_note, image_url, image_url_2?, image_url_3?, longevity_rating (1..10), sillage_rating (1..10), collection_id?, stock_quantity (0..10000) }` | Created `Perfume` |
| `PUT /api/admin/perfumes/{id}` | `PerfumeAdminCreate` | Updated `Perfume` |
| `DELETE /api/admin/perfumes/{id}` | — | `{ message }` |
| `GET /api/admin/collections` | — | `Collection[]` |
| `POST /api/admin/collections` | `{ name, description, image_url? }` | Created `Collection` |
| `PUT /api/admin/collections/{id}` | `{ name, description, image_url? }` | Updated `Collection` |
| `DELETE /api/admin/collections/{id}` | — | `{ message }` |
| `GET /api/admin/orders` | Query: `page`, `limit` | Array with decrypted `phone`, `address`, `payment_txid`, `items[]`, `status`, `total_payable` |
| `PUT /api/admin/orders/{id}/status` | `{ status: Pending_Verify\|Verified\|Shipped\|Delivered\|Cancelled }` | `{ message }` |
| `DELETE /api/admin/orders/{id}` | — | `{ message }` |
| `GET /api/admin/coupons` | — | `{ id, code, discount_type, discount_value, min_order_amount, max_uses, current_uses, is_active, expires_at, created_at }[]` |
| `POST /api/admin/coupons` | `{ code, discount_type (percentage\|fixed), discount_value (>0), min_order_amount (>=0), max_uses (>=1), is_active }` | `{ message, id }` |
| `DELETE /api/admin/coupons/{coupon_id}` | — | `{ message }` |
| `DELETE /api/admin/reviews/{id}` | — | `{ message }` |
| `PUT /api/admin/pages/{page_key}` | `{ title, content_json }` (`page_key` in `about\|contact\|policies`) | Updated `PageContent` |
| `POST /api/layout` & `PUT /api/layout` | `{ route, page: { title, seo_description?, seo_keywords?, is_published? }, components: [{ name, sort_order, content, is_active? }] }` | `{ status, message, route }` |

---

## 5. Architecture, Asset & Security Guardrails

1. **Legacy Archive & Asset Continuity:**
   - Archive legacy `frontend/*.html`, `frontend/css/`, `frontend/js/`, `frontend/manifest.json`, `frontend/sw.js` to `archive/legacy-frontend/`.
   - Preserve `frontend/images/` in place so FastAPI's `app.mount("/static/images", ...)` continues serving every seeded `/static/images/*.png` asset unchanged.
2. **Vite Dev Proxy (Same-Origin Cookies & Images):**
   - Configure `vite.config.ts` server on port `5173` with `proxy`:
     - `/api` → `http://127.0.0.1:8080` (`changeOrigin: false`)
     - `/static` → `http://127.0.0.1:8080` (`changeOrigin: false`)
   - Keeps `scentice_admin_session` cookie same-origin on `http://localhost:5173` while preserving CORS `ALLOWED_ORIGINS` compatibility.
3. **Security & Code Hygiene:**
   - **Zero `innerHTML` / `dangerouslySetInnerHTML`** across all React components and utilities.
   - **Zero `localStorage` / `Authorization: Bearer`** for admin authentication; every admin fetch uses `credentials: "include"`.
   - Validate Google Maps iframe URLs (`https://www.google.com/maps/embed`) and sanitize external URLs (`https://` or relative `/`) before rendering `href` / `src`.
4. **Rate-Limit Aware Data Fetching:**
   - Centralize catalog (`/api/perfumes`), collections (`/api/collections`), provinces (`/api/provinces`), and shipping info (`/api/shipping-info`) in an in-memory request-deduplicating store with TTL caching so navigation stays comfortably below `30/min` limits, and debounce search queries (`300ms`).
