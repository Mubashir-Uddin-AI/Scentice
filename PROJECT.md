# Project: Scentice Headless CMS

## Architecture
This project implements an Infinite-Flexibility Headless CMS for Scentice.
- **Backend Layout Service**: FastAPI endpoints `GET /api/layout` and `POST /api/layout` backed by SQLAlchemy/SQLite.
- **Database Schema**: Relational database tables `pages`, `components_registry`, `page_components`, `navigation_links`, and `design_tokens`.
- **Frontend Interpreter**: JavaScript module in `frontend/js/` that dynamically loads route layout, injects design tokens as CSS variables, and renders layouts dynamically using registered components.
- **Admin Visual Configurator**: Interface in `frontend/admin.html` allowing visual layout customization, schema-driven input fields, sanitizing script/iframe payloads, and updating layouts transactionally.

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Exploration & Test Framework | Set up workspace, E2E test infra, analyze pages/components | None | DONE |
| M2 | Schema-Driven Database Layout | Create tables, write seed script, implement backend layout endpoints with transactions | M1 | DONE |
| M3 | Frontend Interpreter Engine | Dynamic client rendering engine mapping routes and applying tokens | M2 | IN_PROGRESS (Worker: 1dee396f) |
| M4 | Visual Layout Configurator | Input forms in admin dashboard reflecting registry schemas | M3 | IN_PROGRESS (Worker: 1dee396f) |
| M5 | Security Auditing & Neutralization | Strictly filter script/iframe blocks, ensure SQL transaction rollback | M4 | PLANNED |
| M6 | E2E Integration Pass | Execute E2E test suite (Tiers 1-4), verify storefront dynamic rendering | M5 | PLANNED |
| M7 | Adversarial Hardening (Tier 5) | Challenger-led whitebox coverage, adversarial test cases | M6 | PLANNED |
| M8 | Final Audit & Handoff | Clean Forensic Audit, prepare handoff report to Sentinel | M7 | PLANNED |

## Interface Contracts
### Client ↔ Layout API
#### `GET /api/layout`
- **Query Params**: `route` (string, e.g. `/`, `/about`)
- **Response**: JSON matching CMS configuration schema:
```json
{
  "page": {
    "route": "/",
    "title": "Home Page",
    "seo_description": "Premium Luxury Fragrances",
    "seo_keywords": "perfume, luxury"
  },
  "components": [
    {
      "id": 1,
      "name": "HERO",
      "sort_order": 1,
      "content": {
        "title": "Aura Oud",
        "subtitle": "Warm amber & rich sandalwood",
        "image_url": "/static/images/aura_oud.png"
      }
    }
  ],
  "navigation": [
    {
      "id": 1,
      "label": "Home",
      "url": "/",
      "parent_id": null,
      "sort_order": 1,
      "children": []
    }
  ],
  "design_tokens": {
    "background_color": "#FAF8F5",
    "border_radius": "8px"
  }
}
```

#### `POST /api/layout`
- **Request Body**: Updates to layout configuration (pages, components, navigation, tokens)
- **Response**: Status JSON

## Code Layout
- `backend/models.py` (relational models)
- `backend/routes/admin.py` (admin endpoint validation and updates)
- `backend/routes/perfumes.py` or new `backend/routes/cms.py` (layout GET API)
- `backend/seed.py` (adds mock pages, navigation links, design tokens, and registered components)
- `frontend/js/cms_interpreter.js` (interprets dynamic page layouts)
- `frontend/admin.html` (layout config form rendering input schemas)
