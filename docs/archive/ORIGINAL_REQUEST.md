# Original User Request

## Initial Request — 2026-07-17T02:52:40+05:00

# Teamwork Project Prompt

## Project Description
Implement an Infinite-Flexibility Headless CMS for Scentice Maison de Parfum. This system will feature a 100% schema-driven visual page builder, backend database tables for component registry and navigation, a frontend dynamic interpreter engine, and a secure visual form editor in the admin panel.

Working directory: `c:\Users\mubas\Desktop\Scentice`
Integrity mode: `development`

## Requirements

### R1. Schema-Driven Database Layout
Implement relational database tables supporting:
- `pages` registry for route mapping, titles, and SEO details.
- `components_registry` storing component specs (HERO, GRID, BANNER, etc.) and schema definitions.
- `page_components` containing sorting orders and key-value content payloads.
- `navigation_links` handling hierarchical navigation lists.
- `design_tokens` mapping visual properties (colors, rounding, dimensions).

### R2. Frontend Interpreter Engine
Develop a dynamic client-side rendering engine that:
- Captures current routes, requests layout configurations from the backend, and injects styling variables.
- Iterates over layout blocks to render HTML components sequentially using dynamic layouts.

### R3. Visual Layout Configurator in Admin Dashboard
Create an editor interface in the admin panel that:
- Automatically renders inputs, selectors, and placement controls based on active component schemas.
- Saves modified configurations to the backend database registry.

### R4. Security Auditing
Implement strict input filtering for XSS script blocks, API payload validation, and SQL transaction rollbacks for layout updates.

## Acceptance Criteria

### Backend Specifications
- [ ] Database contains relational tables: `pages`, `components_registry`, `page_components`, `navigation_links`, and `design_tokens`.
- [ ] Endpoint `GET /api/layout` returns JSON matching the blueprint structure.
- [ ] Update requests to `/api/layout` execute in atomic database transactions.

### Frontend Integration
- [ ] Product homepage is rendered dynamically from layout JSON data instead of hard-coded templates.
- [ ] Clicking menu links or quiz recommendations successfully maps route configurations and updates design tokens.

### Admin Controls
- [ ] Admin panel parses schemas to display component configuration input fields.
- [ ] Layout updates are persisted to the database and reflected on the page instantly.
- [ ] Script and iframe blocks submitted via visual configurations are neutralized.
