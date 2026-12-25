---
trigger: glob
globs: "frontend/**/*"
---

# Frontend UI & Checkout Rules

## Dual-Surface Design System
- Use the two surface classes from `frontend/src/index.css` and `frontend/tailwind.config.ts`:
  - **Obsidian Dark (`.surface-obsidian`)**: `#070709` bg, `#0E0E12` surface, `#141419` card, `#F5F2EB` text, `#A19B91` muted. Used for `/`, `/collections`, `/quiz`, `/about`, global header/footer, and `CartDrawer`.
  - **Warm Editorial Ivory (`.surface-ivory`)**: `#FAF8F5` bg, `#F5F2EB` surface, `#FFFFFF` elevated, `#1C1917` ink, `#57534E` muted, `#E5E0D8` border. Used for `/product/:id`, `/checkout`, `/track-order`, `/contact`, `/policies`, and Admin.
- **Accents & Type**: Champagne Gold (`gold-primary` `#D4AF37`, `gold-hover` `#E3C35A`, `gold-ink` `#9A7414`). `Cormorant Garamond` / `Playfair Display` for serif headings, `Inter` for UI, `font-mono` for order refs and tabular PKR pricing.
- Reuse semantic Tailwind/CSS-variable tokens (`bg-obsidian-*`, `bg-ivory-*`, `text-gold-*`) instead of hardcoded ad-hoc hex values that break surface contrast.

## Tailwind & shadcn/ui Patterns
- Import UI primitives from `@/components/ui/*` (Radix-backed shadcn/ui configured in `components.json`).
- Use `cn()` from `@/lib/utils` to merge conditional classes; keep `@/` path alias consistent.
- Format currency strictly with `formatPKR()` and UTC timestamps with `formatOrderDate()` (`en-PK`).
- Use Lucide React icons; keep layouts responsive and free of horizontal overflow (`overflow-x-hidden`).

## Obscured Admin Routing
- Read admin path from `import.meta.env.VITE_ADMIN_PATH` (fallback `/scentice-ops-7x9k`) in `src/App.tsx`.
- Keep it synchronized with backend `ADMIN_SPA_PATH`.
- Never link or expose the admin URL in `SiteHeader`, `SiteFooter`, `MobileDrawer`, or public pages.
- Keep Admin Studio features modular in `src/components/admin/` (`AdminOverviewTab`, `AdminOrdersTab`, `AdminInventoryTab`, `AdminCollectionsTab`, `AdminCouponsTab`, `AdminReviewsTab`, `AdminCmsTab`, `AdminMessagesTab`).

## API Client & XSS Hygiene
- Always call the backend through `apiFetch` in `src/lib/api.ts` (sets `credentials: 'include'`, strips `Authorization` headers).
- Never store auth tokens, passwords, or customer PII in `localStorage` or `sessionStorage`. Only non-sensitive cart IDs/quantities live in `scentice_cart`.
- Zero `innerHTML` or `dangerouslySetInnerHTML`. Validate external, CMS, and WhatsApp URLs with `safeUrl()` before using in `href`, `src`, or `window.open(..., '_blank', 'noopener,noreferrer')`.

## Checkout & WhatsApp/COD UI Rules
- Both `COD` and `WHATSAPP_ONLINE` MUST commit the order via `POST /api/orders` first, sending `perfume_id` + `qty` only (never client-computed prices or totals).
- Clear the cart only after receiving the server-generated `order_ref` (`SCT-KHI-...`), and only then launch the pre-filled WhatsApp concierge link built from `PAYMENT_CONFIG` (`src/config/payment.ts`) via `safeUrl()`.
- Normalize Pakistani mobile input to `03XXXXXXXXX` (`/^03\d{9}$/`) and drive cascading **Province → City** selects from `GET /api/provinces`.
- Enforce `MAX_CART_BOTTLES = 10` in both `CartContext` and `CheckoutPage`.
- Handle duplicate-order (`409`) and pending-order-cap (`429`) API errors clearly with user-facing guidance and WhatsApp support fallback.
