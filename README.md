# Scentice — Pakistan's Premium Luxury Perfume House

> *Every Scent Tells A Story*

Scentice is a high-end, responsive e-commerce web application crafted to deliver an immersive, sensory shopping experience. The visual design is inspired by Dior's warm minimalism, utilizing a premium Warm Ivory, Cashmere Cream, and Champagne Gold theme.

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
   * Install Python dependencies (`fastapi`, `uvicorn`, `cryptography`, `sqlalchemy`)
   * Check or generate the secure AES-256 encryption key inside `backend/.env`
   * Launch the FastAPI backend on port `8080`
3. Access the storefront locally at: **[http://localhost:8080](http://localhost:8080)**

---

## 📁 Repository Structure

```
Scentice/
├── backend/
│   ├── main.py          # FastAPI application entry point & serving routes
│   ├── database.py      # SQLAlchemy + SQLite engine configurations
│   ├── models.py        # Relational models (perfumes, orders, reviews, etc.)
│   ├── schemas.py       # Pydantic input/output schemas with custom validators
│   ├── security.py      # AES-256 Fernet PII encryption, input sanitization
│   ├── seed.py          # Seeder script populating catalog & initial reviews
│   ├── test_suite.py    # Suite of 15 automated database and api tests
│   └── routes/
│       ├── perfumes.py  # Endpoints managing catalog, collections, & reviews
│       └── orders.py    # Endpoints managing checkouts & order tracking
├── frontend/
│   ├── index.html       # Storefront homepage (Hero, Catalog grid, Scent Quiz)
│   ├── product.html     # Dynamic sensory details studio page
│   ├── admin.html       # Dior-themed administrative control panel login & dashboard
│   ├── css/
│   │   └── styles.css   # Main design system styles and custom variable sheet
│   └── js/
│       ├── app.js       # Storefront catalog retrieval & золотая пыль particle slider
│       ├── product.js   # Dynamic details controller, review posting, & metrics trackers
│       ├── quiz.js      # Weighted heuristic scent finder quiz algorithm
│       ├── cart.js      # Shopping bag state and localStorage synchronization engine
│       ├── checkout.js  # COD & Mobile Wallet checkout form validator
│       ├── admin.js     # Admin verification logs loader and state updater
│       └── toast.js     # Premium micro-notification status alerts
├── requirements.txt     # Python backend dependencies list
└── start.ps1            # Auto-setup and launch utility script
```

---

## ⚙️ Key Feature Modules

### 1. Dynamic Detail Canvas (`product.html` / `product.js`)
* **Aspect-Ratio Grid**: Designed with a left-column `4:5` media frame and product description, paired with a right-column sensory selector block.
* **Olfactory Performance Matrix**: Translates numeric ratings (1–10) from the database into sliding timeline bars for longevity and sillage.
* **Vibe & Context Mapping**: Displays optimal season and occasion recommendations for each fragrance.
* **Paginated Impressions**: Showcases the 5 latest reviews, featuring a toggle button to reveal more reviews without page reloads.

### 2. Scent Finder Quiz (`quiz.js`)
* Runs a 3-step question flow analyzing user preferences (occasion, notes preference, and desired projection).
* Utilizes a weighted heuristic algorithm matching choices against database scent groups to recommend a signature fragrance.
* Recommendation card links the user directly to the detail page for that fragrance.

### 3. Administrative Portal (`admin.html` / `admin.js`)
* Styled under the Dior warm ivory theme.
* Securely authenticated via PBKDF2 hash checking of credentials against `.env` variables.
* Provides order logs tracking, decrypted shipping coordinates viewing, and real-time status updates (e.g. *Pending* → *Shipped*).

---

## 🔒 Production Security Framework

Scentice implements zero-leakage security architectures to protect customer data and payment processing:
* **PII Encryption**: Encrypts customer phone numbers and complete addresses before database insertion using AES-256 (Fernet) encryption.
* **XSS & Script Sanitization**: Cleanses all incoming strings on the backend using regex filters to strip script and iframe injections.
* **Anti-Tampering Pricing**: Recalculates all order totals strictly using prices fetched from the database, ignoring client-side values.
* **Order Volumetric Cap**: Enforces a strict validator limiting checkouts to a maximum of 10 bottles per order.
* **API Protection**: Sets rate limits (60 req/min) and outputs security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy`).

---

## 🌐 API Endpoint Reference

| Method | Endpoint | Payload / Params | Description |
| :--- | :--- | :--- | :--- |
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
This runs 15 automated test cases validating:
1. **Catalog Retrieval & Filtering**
2. **Order Constraints**: Verification of the 10-bottle cap, phone formats, and shipping thresholds.
3. **Price Tampering Prevention**: Confirming client-submitted price totals are ignored and recomputed.
4. **Data Protection**: AES-256 PII encryption/decryption validation.
5. **XSS Protection**: Ensuring HTML script tags are stripped.
6. **API Security**: Validating rate limits and headers.
