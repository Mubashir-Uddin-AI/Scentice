# Scentice — Full-Stack Luxury Perfume E-Commerce Platform

Build the complete Scentice web application from your four blueprints: a FastAPI backend with SQLite database, and a premium luxury noir frontend — all in a single deployable project.

## User Review Required

> [!IMPORTANT]
> **Product catalog data needed.** Your images show 8 fragrances: **Aura Oud, Millioms, Sassy, Flora, Destination, Signature, Twin Gold, Imagination**. I'll need to assign scent notes, prices, and scent groups to each. I'll use realistic placeholder data from your blueprint examples — you can adjust these after the build.

> [!IMPORTANT]
> **Architecture decision: Monorepo single-project structure.** The backend (FastAPI) will serve the frontend's static files directly during development. This means you run a single `python main.py` and the entire site works — no separate frontend server needed. For production, the frontend deploys to a CDN (Vercel/Netlify) and calls the FastAPI backend on Railway/Render.

> [!WARNING]
> **No real payment gateway integration in this build.** The EasyPaisa/JazzCash merchant Push API requires merchant credentials and contract signing. The checkout will implement the **Manual Transfer + TxID Verification** flow (SOP 1 from your blueprint) where customers enter their Transaction ID. COD and IBFT will also be fully functional UI-wise with backend order tracking.

## Open Questions

> [!IMPORTANT]
> **Free shipping threshold?** Your blueprint mentions a free-shipping progress bar. What's the threshold in PKR? I'll default to **Rs. 5,000** unless you specify otherwise.

> [!IMPORTANT]
> **Flat shipping rate?** What do you charge for delivery below the free-shipping threshold? I'll default to **Rs. 200** unless specified.

---

## Proposed Changes

### Backend — FastAPI Server & Database

The entire backend lives in a `backend/` directory with clean separation of concerns.

#### [NEW] [main.py](file:///c:/Users/mubas/Desktop/Scentice/backend/main.py)
- FastAPI application entry point
- CORS middleware configured for dev (`localhost`) and production (`scentice.pk`)
- Security headers middleware (CSP, X-Frame-Options, HSTS)
- Rate limiting middleware (using `slowapi`)
- Mounts `/static` for local image fallback
- Includes all API routers

#### [NEW] [database.py](file:///c:/Users/mubas/Desktop/Scentice/backend/database.py)
- SQLite connection with `DATABASE_URL` environment variable override for PostgreSQL migration
- SQLAlchemy ORM setup with session management
- Database initialization script that creates all three tables

#### [NEW] [models.py](file:///c:/Users/mubas/Desktop/Scentice/backend/models.py)
- SQLAlchemy ORM models for `perfumes`, `orders`, `order_items`
- Exact schema matching your Database Blueprint
- Relationship mappings between orders and order_items

#### [NEW] [schemas.py](file:///c:/Users/mubas/Desktop/Scentice/backend/schemas.py)
- Pydantic validation models:
  - `PerfumeResponse` — serializes perfume data with CDN image URLs
  - `OrderCreate` — validates checkout with Pakistani phone regex `^(03)[0-9]{9}$`, max 10 bottles cap, province/city validation
  - `OrderResponse` — returns order reference, status, encrypted PII summary
  - `OrderVerifyResponse` — status check response

#### [NEW] [security.py](file:///c:/Users/mubas/Desktop/Scentice/backend/security.py)
- Fernet AES-256 encryption/decryption for PII fields (phone, address)
- `ENCRYPTION_KEY` loaded from environment variables
- Input sanitization: strips HTML/JS from all string fields
- Order reference generator: `SCT-KHI-[6-char HEX]` format

#### [NEW] [routes/perfumes.py](file:///c:/Users/mubas/Desktop/Scentice/backend/routes/perfumes.py)
- `GET /api/perfumes` — returns full catalog with prices in PKR, image URLs, scent notes
- Optional query params: `?scent_group=Woody&intensity=Eau+de+Parfum` for filtering

#### [NEW] [routes/orders.py](file:///c:/Users/mubas/Desktop/Scentice/backend/routes/orders.py)
- `POST /api/orders` — checkout endpoint with:
  - Server-side price recalculation (never trusts frontend totals)
  - Volume cap (max 10 bottles)
  - Phone validation
  - PII encryption before database write
  - Unique `SCT-KHI-XXXXXX` reference generation
- `GET /api/orders/verify/{reference_id}` — order status lookup

#### [NEW] [seed.py](file:///c:/Users/mubas/Desktop/Scentice/backend/seed.py)
- Seeds the database with all 8 Scentice fragrances
- Uses your generated product images as the `image_url` paths
- Realistic scent notes, prices, and groups based on your bottle photography

#### [NEW] [.env.example](file:///c:/Users/mubas/Desktop/Scentice/backend/.env.example)
- Template for environment variables: `DATABASE_URL`, `ENCRYPTION_KEY`, `ALLOWED_ORIGINS`

---

### Frontend — Premium Luxury Noir Storefront

A single-page application built with vanilla HTML, CSS, and JavaScript. No framework — fast, lightweight, and ready to deploy to any CDN.

#### [NEW] [index.html](file:///c:/Users/mubas/Desktop/Scentice/frontend/index.html)
- Semantic HTML5 structure with full SEO meta tags
- Google Fonts: Playfair Display (headings) + Plus Jakarta Sans (body)
- Sections:
  1. **Hero** — Full-viewport cinematic hero with your `hero_banner.png`, animated gold particle overlay, tagline "Every Scent Tells A Story"
  2. **Collection Grid** — Responsive 1/2/3-column perfume catalog with gold-bordered image cards
  3. **Scent Finder Quiz** — Step-by-step modal overlay (Occasion → Notes → Intensity → Result)
  4. **About/Story** — Brand story section with the gift set image
  5. **Footer** — WhatsApp contact (0316-1744253), Instagram, scentice.shop links

#### [NEW] [css/styles.css](file:///c:/Users/mubas/Desktop/Scentice/frontend/css/styles.css)
- Complete design system:
  - **Colors:** Onyx Black `#0F0F0F`, Satin Gold `#D4AF37`, Pearl `#F9F6F0`, Muted `#A3A3A3`
  - **Typography:** Playfair Display for luxury headings, Plus Jakarta Sans for body
  - **Components:** Gold gradient borders, glassmorphism cards (`backdrop-filter: blur(10px)`), floating toast notifications
  - **Animations:** Fade-in on scroll, hover zoom on product cards, gold shimmer effects, smooth page transitions
  - **Responsive:** Mobile-first with breakpoints at 768px (tablet) and 1024px (desktop)
  - **Zero CLS:** All images use `aspect-ratio: 4/5` containers

#### [NEW] [js/app.js](file:///c:/Users/mubas/Desktop/Scentice/frontend/js/app.js)
- Core application logic:
  - Fetches perfume catalog from `/api/perfumes`
  - Renders product grid dynamically
  - Scent group filter buttons (All, Woody, Floral, Spicy, Citrus)
  - Intersection Observer for scroll-triggered animations
  - Gold particle animation on the hero section (canvas-based)

#### [NEW] [js/cart.js](file:///c:/Users/mubas/Desktop/Scentice/frontend/js/cart.js)
- Shopping cart system:
  - Slide-in drawer from the right
  - `localStorage` persistence across refreshes
  - Add/remove/update quantity
  - Free shipping progress bar (animated, shows "Add Rs. X more to unlock Free Delivery")
  - Cart badge with item count on the nav icon
  - Subtotal + shipping calculation in PKR

#### [NEW] [js/checkout.js](file:///c:/Users/mubas/Desktop/Scentice/frontend/js/checkout.js)
- Checkout flow:
  - Pakistani address form with cascading Province → City dropdowns
  - All 7 provinces + ICT, GB, AJK with mapped cities
  - Payment method selector: COD, EasyPaisa, JazzCash, IBFT
  - COD: Simple confirmation
  - EasyPaisa/JazzCash: Shows account details + TxID input field
  - IBFT: Shows full bank IBAN details
  - Phone validation (11-digit `03XXXXXXXXX`)
  - Submits to `POST /api/orders`, receives reference ID
  - Order confirmation screen with reference number

#### [NEW] [js/quiz.js](file:///c:/Users/mubas/Desktop/Scentice/frontend/js/quiz.js)
- Scent Finder Quiz:
  - 3-step animated modal with progress indicator
  - Step 1: Occasion (Evening Gala / Office / Casual)
  - Step 2: Note Preferences (Earthy & Rich / Floral & Sweet / Citrus & Fresh)
  - Step 3: Intensity (Beast Mode / Moderate Trail)
  - Client-side matching algorithm against loaded catalog
  - Personalized recommendation card with "Add to Cart" button
  - Uses `scent_quiz_bg.png` as backdrop

#### [NEW] [js/toast.js](file:///c:/Users/mubas/Desktop/Scentice/frontend/js/toast.js)
- Custom toast notification system (no browser alerts)
  - Bottom-right on desktop, top-center on mobile
  - Success (gold), Error (red), Info (white) variants
  - Auto-dismiss after 3 seconds with smooth animation

---

### Static Assets

#### [NEW] [frontend/images/](file:///c:/Users/mubas/Desktop/Scentice/frontend/images/)
- Copy all generated product images (`generated/*.png`) into the frontend static folder
- These serve as the local dev fallback per your CDN pipeline blueprint

---

### Configuration & Dev Tooling

#### [NEW] [requirements.txt](file:///c:/Users/mubas/Desktop/Scentice/requirements.txt)
- `fastapi`, `uvicorn`, `sqlalchemy`, `pydantic`, `cryptography`, `slowapi`, `python-dotenv`

#### [NEW] [README.md](file:///c:/Users/mubas/Desktop/Scentice/README.md)
- Quick start guide, environment setup, and deployment instructions

---

## Verification Plan

### Automated Tests
```bash
# Start the server
python backend/main.py

# Test API endpoints
curl http://localhost:8000/api/perfumes
curl -X POST http://localhost:8000/api/orders -H "Content-Type: application/json" -d "{...}"
curl http://localhost:8000/api/orders/verify/SCT-KHI-XXXXXX
```

### Manual Verification
- Open `http://localhost:8000` in browser
- Verify hero section loads with animations and product images
- Test the Scent Finder Quiz flow end-to-end
- Add items to cart, verify localStorage persistence on refresh
- Complete a checkout with COD payment
- Verify order reference is generated and status returns via verify endpoint
- Test responsive layout on mobile viewport
- Confirm free shipping bar animates correctly
