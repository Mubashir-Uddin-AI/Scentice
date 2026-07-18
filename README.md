# Scentice — Pakistan's Premium Luxury Perfume House

> *Every Scent Tells A Story*

Scentice is a high-end, responsive e-commerce web application crafted to deliver an immersive, sensory shopping experience. The visual design is inspired by Dior's warm minimalism, utilizing a premium Warm Ivory, Cashmere Cream, and Champagne Gold theme.

Scentice features a **100% schema-driven Infinite-Flexibility Headless CMS** that allows marketing and admin teams to dynamically build pages, rearrange layout structures, edit styles, and modify navigation directly from a visual admin interface—with zero frontend code redeployments.

---

## 🎨 Theme & Visual Design System

Scentice adheres to a strict Warm Luxury Ivory design language defined in [styles.css](file:///c:/Users/mubas/Desktop/Scentice/frontend/css/styles.css):
* **Colors**:
  * `Background & Surface`: Warm Matte Ivory (`#FAF8F5`)
  * `Containers & Backings`: Cashmere Cream (`#F5F2EB`)
  * `Typography & Outlines`: Espresso Charcoal (`#1C1917`)
  * `Accents & Highlights`: Champagne Gold (`#D4AF37`)
* **Typography**:
  * Headings: Elegant Serif (`Playfair Display`)
  * Body & Controls: Clean Sans-Serif (`Inter`)
* **UI Features**: Gold-dust floating particle hero section, custom scrollbars, subtle micro-animations on interactive cards, and smooth sliding drawer layouts.

---

## 🚀 Quick Start (One-Click Launch)

The easiest way to get Scentice running is using the pre-configured PowerShell startup script:

1. Open a **PowerShell terminal** in the project root directory (`c:\Users\mubas\Desktop\Scentice`).
2. Run the startup script:
   ```powershell
   .\start.ps1
   ```
   This automated script will:
   * Copy perfume catalog images to `frontend/images/`
   * Install Python dependencies (`fastapi`, `uvicorn`, `cryptography`, `sqlalchemy`, `bleach`)
   * Check or generate the secure AES-256 encryption key inside `backend/.env`
   * Launch the FastAPI backend on port `8080` and reset/seed the SQLite database
3. Access the storefront locally at: **[http://localhost:8080](http://localhost:8080)**

---

## 📁 Repository Structure

```
Scentice/
├── backend/
│   ├── main.py          # FastAPI application entry point, middleware & serving routes
│   ├── database.py      # SQLAlchemy + SQLite engine configurations
│   ├── models.py        # Relational models (perfumes, orders, pages, page_components, etc.)
│   ├── schemas.py       # Pydantic input/output schemas with custom validators
│   ├── security.py      # AES-256 Fernet PII encryption, input HTML sanitization
│   ├── seed.py          # Seeder script populating database tables with CMS defaults & perfumes
│   ├── test_suite.py    # Suite of 21 automated database, API, and layout tests
│   └── routes/
│       ├── admin.py     # Admin authentication & orders operations
│       ├── cms.py       # Layout resolver, components registry, & schema endpoints
│       ├── orders.py    # Checkout operations & order status verification
│       └── perfumes.py  # Endpoints managing catalog, collections, & reviews
├── frontend/
│   ├── index.html       # Storefront homepage (Hero, Catalog grid, Scent Quiz, CMS Mount)
│   ├── product.html     # Dynamic sensory details studio page
│   ├── admin.html       # Dior-themed administrative dashboard & CMS visual editor
│   ├── css/
│   │   └── styles.css   # Main design system styles and custom variable sheet
│   └── js/
│       ├── app.js       # Storefront catalog retrieval & gold particle hero
│       ├── product.js   # Dynamic details controller, review posting, & metrics trackers
│       ├── quiz.js      # Weighted heuristic scent finder quiz matching details link
│       ├── cms_interpreter.js # Dynamic interpreter rendering pages from CMS JSON schemas
│       ├── cart.js      # Shopping bag state and localStorage synchronization engine
│       ├── checkout.js  # COD & Mobile Wallet checkout form validator
│       ├── admin.js     # Admin verification logs and CMS visual drag-drop form builder
│       └── toast.js     # Premium micro-notification status alerts
├── requirements.txt     # Python backend dependencies list
└── start.ps1            # Auto-setup and launch utility script
```

---

## ⚙️ Key Feature Modules

### 1. Dynamic Headless CMS & Visual Page Builder (Stitch Model)
* **Schema-Driven Database Layout**: Relational database tables handle all structural layouts, component registries, active page component instances, navigation links, and design tokens.
* **Frontend Interpreter Engine (`cms_interpreter.js`)**: A clean-canvas runtime engine that dynamically:
  * Resolves current route paths and fetches layouts from the backend layout resolver API.
  * Injects active design tokens into CSS root variables.
  * Iterates over component layout hierarchies (e.g., HERO, GRID, BANNER) to generate HTML blocks dynamically based on sort orders.
* **Visual Configurator Editor (Admin Dashboard)**: An interface within the admin panel that:
  * Fetches the registered components and schemas registry.
  * Automatically constructs custom configuration input fields based on component schemas.
  * Allows administrators to modify titles, descriptions, images, button actions, toggle active states, rearrange block order, and save configurations instantly.

### 2. Product Detail Studio (`product.html` / `product.js`)
* **Aspect-Ratio Layout**: Left-column aspect-ratio `4:5` media frame and product description, paired with a right-column selector.
* **Olfactory Performance Matrix**: Translates numeric ratings (1–10) from the database into sliding timeline bars for longevity and sillage.
* **Vibe & Context Mapping**: Displays optimal season and occasion recommendations for each fragrance.
* **Paginated Impressions**: Showcases the 5 latest reviews, featuring a toggle button to reveal more reviews without page reloads.

### 3. Scent Finder Quiz (`quiz.js`)
* Runs a 3-step question flow analyzing user preferences (occasion, notes preference, and desired sillage).
* Matches choices using a weighted heuristic algorithm against database scent groups to recommend a signature fragrance.
* Recommendation card links the user directly to the detail page for that fragrance.

---

## 🔒 Production Security Framework

Scentice implements zero-leakage security architectures to protect customer data and page builder integrity:
* **PII Encryption**: Encrypts customer phone numbers and complete addresses before database insertion using AES-256 (Fernet) encryption.
* **Anti-Tampering Pricing**: Recalculates all order totals strictly using prices fetched from the database, ignoring client-side values.
* **XSS Sanitization**: Runs input validation and HTML sanitization (`bleach`) on customer reviews, checkout forms, and CMS layout content payloads before persisting them.
* **Database Stability**: Layout operations execute inside atomic database transaction scopes, ensuring a full rollback if schema validation fails.
* **API Protection**: Sets rate limits (60 req/min) and outputs security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy`).

---

## 🌐 API Endpoint Reference

| Method | Endpoint | Payload / Params | Description |
| :--- | :--- | :--- | :--- |
| **GET** | `/api/layout` | Query `route` | Retrieves page metadata, sorted active components, navigation menu links, and design tokens for a route path. |
| **POST** | `/api/layout` | Layout JSON | Creates or completely overwrites a page layout transactionally. |
| **PUT** | `/api/layout` | Layout JSON | Updates a page layout transactionally. |
| **GET** | `/api/cms/components` | None | Retrieves all registered components and their schema definitions. |
| **GET** | `/api/perfumes` | None | Retrieves all fragrances in the catalog. |
| **GET** | `/api/collections` | None | Retrieves collection metadata groups. |
| **GET** | `/api/perfumes/{id}/reviews` | URL `id` | Retrieves customer reviews for a perfume. |
| **POST** | `/api/perfumes/{id}/reviews` | Review JSON | Submits a new review. |
| **GET** | `/api/provinces` | None | Retrieves Pakistani province to city lists. |
| **GET** | `/api/shipping-info` | None | Retrieves base shipping fee and free threshold. |
| **POST** | `/api/orders` | Order JSON | Submits a new order (Checkout). |
| **GET** | `/api/orders/verify/{ref}` | Path `ref` | Retrieves tracking status of an order. |
| **POST** | `/api/admin/login` | Login JSON | Authenticates administrator sessions. |
| **GET** | `/api/admin/orders` | Auth Header | Lists all orders (Admin-only). |
| **POST** | `/api/admin/orders/{id}/status` | Auth Header + status JSON | Updates order status (Admin-only). |

---

## 🧪 Automated Testing Suite

Verify backend logic, validation constraints, and database security by running:
```powershell
python backend/test_suite.py
```
This runs 21 automated test cases validating:
1. **Catalog Retrieval & Filtering**
2. **Order Constraints**: Verification of the 10-bottle cap, phone formats, and shipping thresholds.
3. **Price Tampering Prevention**: Confirming client-submitted price totals are ignored and recomputed.
4. **Data Protection**: AES-256 PII encryption/decryption validation.
5. **XSS Protection**: Ensuring HTML script tags are stripped on reviews and checkout fields.
6. **API Security**: Validating rate limits and headers.
7. **CMS Layout APIs**: Verifying components registry query, route layout retrieval, layout updates with XSS cleaning, and database transactional rollbacks on update failures.
