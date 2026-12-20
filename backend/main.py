"""
Scentice — FastAPI Application Entry Point
Premium Pakistani perfume e-commerce backend.

Run: python main.py
Visit: http://localhost:8000
"""

import os
import sys
import time
from pathlib import Path
from typing import Optional
from contextlib import asynccontextmanager
from xml.sax.saxutils import escape as xml_escape

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from dotenv import load_dotenv

load_dotenv()

# Add backend dir to path for imports
sys.path.insert(0, str(Path(__file__).parent))

from database import init_db, IS_PRODUCTION as _DB_IS_PRODUCTION, SCENTICE_ENV
from routes.perfumes import router as perfumes_router
from routes.orders import router as orders_router
from routes.admin import router as admin_router
from routes.cms import router as cms_router
from routes.contact import router as contact_router
from seed import seed_database


# ---------------------------------------------------------------------------
# Rate Limiter
# ---------------------------------------------------------------------------
from security import limiter


PORT = int(os.getenv("PORT", 8080))


# ---------------------------------------------------------------------------
# Environment Detection
# ---------------------------------------------------------------------------
IS_PRODUCTION = _DB_IS_PRODUCTION


# ---------------------------------------------------------------------------
# Application Lifespan
# ---------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database and seed data on startup in local SQLite dev only."""
    env = SCENTICE_ENV
    if env == "testing":
        print("[Scentice] Skipping database initialization and seeding (testing mode)")
    elif not IS_PRODUCTION and os.getenv("DATABASE_URL", "sqlite:///./scentice.db").startswith("sqlite"):
        print("[Scentice] Initializing database...")
        init_db()
        seed_database()
    else:
        print("[Scentice] Skipping init_db/seed_database (production or non-SQLite database; use Alembic migrations)")
    print(f"[Scentice] Server ready at http://localhost:{PORT}")
    yield
    print("[Scentice] Shutting down...")


# ---------------------------------------------------------------------------
# FastAPI App — disable docs/OpenAPI in production to hide API surface
# ---------------------------------------------------------------------------
app = FastAPI(
    title="Scentice API",
    description="Premium Pakistani Perfume E-Commerce Backend",
    version="1.0.0",
    lifespan=lifespan,
    docs_url=None if IS_PRODUCTION else "/docs",
    redoc_url=None if IS_PRODUCTION else "/redoc",
    openapi_url=None if IS_PRODUCTION else "/openapi.json",
)

# Attach rate limiter
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)


# ---------------------------------------------------------------------------
# CORS Middleware (fail closed in production)
# ---------------------------------------------------------------------------
_DEFAULT_DEV_ORIGINS = (
    "http://localhost:5173,http://127.0.0.1:5173,"
    "http://localhost:8080,http://127.0.0.1:8080,"
    "http://localhost:8000,http://127.0.0.1:8000"
)


def resolve_allowed_origins(raw_origins: Optional[str], is_production: bool) -> list[str]:
    """Parse and validate CORS allowed origins, failing closed on unsafe configs."""
    cleaned = (raw_origins or "").strip()
    if is_production:
        if not cleaned:
            raise RuntimeError(
                "[SECURITY] ALLOWED_ORIGINS must be explicitly set when SCENTICE_ENV=production."
            )
        origins = [o.strip() for o in cleaned.split(",") if o.strip()]
        if not origins:
            raise RuntimeError(
                "[SECURITY] ALLOWED_ORIGINS must contain at least one HTTPS origin in production."
            )
        for origin in origins:
            if "*" in origin:
                raise RuntimeError(
                    "[SECURITY] Wildcard '*' is forbidden in ALLOWED_ORIGINS when credentials are enabled."
                )
            if not origin.lower().startswith("https://"):
                raise RuntimeError(
                    f"[SECURITY] Non-HTTPS origin '{origin}' is forbidden in ALLOWED_ORIGINS in production."
                )
        return origins

    source = cleaned or _DEFAULT_DEV_ORIGINS
    origins = [o.strip() for o in source.split(",") if o.strip()]
    for origin in origins:
        if "*" in origin:
            raise RuntimeError(
                "[SECURITY] Wildcard '*' is forbidden in ALLOWED_ORIGINS when credentials are enabled."
            )
    return origins


ALLOWED_ORIGINS = resolve_allowed_origins(os.getenv("ALLOWED_ORIGINS"), IS_PRODUCTION)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
    max_age=3600,
)


# ---------------------------------------------------------------------------
# Cache-Control Middleware for Static Assets
# ---------------------------------------------------------------------------
@app.middleware("http")
async def add_cache_headers(request: Request, call_next):
    """Add cache-control headers for static assets to improve performance."""
    response = await call_next(request)
    path = request.url.path

    if response.status_code < 400:
        # Cache static assets aggressively
        if (
            path.startswith("/static/")
            or path.startswith("/assets/")
            or path.startswith("/css/")
            or path.startswith("/images/")
        ):
            response.headers["Cache-Control"] = "public, max-age=86400, stale-while-revalidate=604800"
        elif path.endswith(".js"):
            response.headers["Cache-Control"] = "public, max-age=3600, stale-while-revalidate=86400"

    return response

# ---------------------------------------------------------------------------
# Request Timing Middleware
# ---------------------------------------------------------------------------
import logging

logger = logging.getLogger("scentice")
logger.setLevel(logging.INFO)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Return a generic 500 response without leaking tracebacks or request PII."""
    logger.error(
        "Unhandled exception on %s %s: %s",
        request.method,
        request.url.path,
        type(exc).__name__,
    )
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error."},
    )

@app.middleware("http")
async def log_request_timing(request: Request, call_next):
    """Log request processing time for performance monitoring."""
    start = time.time()
    response = await call_next(request)
    duration = time.time() - start
    
    if duration > 1.0:  # Log slow requests
        logger.warning(f"SLOW REQUEST: {request.method} {request.url.path} took {duration:.2f}s")
    
    response.headers['X-Response-Time'] = f"{duration:.3f}s"
    return response


@app.get("/api/health")
async def health_check():
    """Health check endpoint for monitoring."""
    return {
        "status": "healthy",
        "service": "Scentice API",
        "version": "1.0.0"
    }


# ---------------------------------------------------------------------------
# Request Body Size Limit Middleware (1 MB max)
# ---------------------------------------------------------------------------
MAX_BODY_SIZE = 1 * 1024 * 1024  # 1 MB

@app.middleware("http")
async def limit_request_body(request: Request, call_next):
    content_length = request.headers.get("content-length")
    if content_length is not None:
        try:
            content_length_int = int(content_length)
        except ValueError:
            return JSONResponse(
                status_code=400,
                content={"detail": "Invalid Content-Length header."}
            )
        if content_length_int < 0:
            return JSONResponse(
                status_code=400,
                content={"detail": "Invalid Content-Length header."}
            )
        if content_length_int > MAX_BODY_SIZE:
            return JSONResponse(
                status_code=413,
                content={"detail": "Request body too large. Maximum size is 1 MB."}
            )
    
    original_receive = request._receive
    bytes_received = 0

    async def new_receive():
        nonlocal bytes_received
        message = await original_receive()
        if message["type"] == "http.request":
            body = message.get("body", b"")
            bytes_received += len(body)
            if bytes_received > MAX_BODY_SIZE:
                raise ValueError("Request body too large")
        return message

    request._receive = new_receive
    
    try:
        response = await call_next(request)
        return response
    except ValueError as e:
        if str(e) == "Request body too large":
            return JSONResponse(
                status_code=413,
                content={"detail": "Request body too large. Maximum size is 1 MB."}
            )
        raise


# ---------------------------------------------------------------------------
# Security Headers Middleware
# ---------------------------------------------------------------------------
@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    """Append strict security headers to every response."""
    response = await call_next(request)

    # Content-Security-Policy — blocks unauthorized scripts/styles/media
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self'; "
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
        "font-src 'self' https://fonts.gstatic.com; "
        "img-src 'self' data: https://res.cloudinary.com; "
        "connect-src 'self' https://wa.me; "
        "frame-src 'self'; "
        "frame-ancestors 'none'; "
        "base-uri 'self'; "
        "form-action 'self';"
    )

    # Prevent Clickjacking
    response.headers["X-Frame-Options"] = "DENY"

    if IS_PRODUCTION:
        # Force HTTPS (with preload directive for HSTS lists)
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains; preload"

    # Prevent MIME type sniffing
    response.headers["X-Content-Type-Options"] = "nosniff"

    # Referrer Policy
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

    # Permissions Policy — disable sensitive browser features + FLoC opt-out
    response.headers["Permissions-Policy"] = (
        "camera=(), microphone=(), geolocation=(), payment=(), interest-cohort=()"
    )

    # Cache-Control — prevent caching of API responses containing sensitive data
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
        response.headers["Pragma"] = "no-cache"

    # Strip server identification headers entirely
    if "X-Powered-By" in response.headers:
        del response.headers["X-Powered-By"]
    response.headers["Server"] = "Scentice"

    return response


# ---------------------------------------------------------------------------
# API Routes
# ---------------------------------------------------------------------------
app.include_router(perfumes_router)
app.include_router(orders_router)
app.include_router(admin_router)
app.include_router(cms_router)
app.include_router(contact_router)


# ---------------------------------------------------------------------------
# Static File Serving
# ---------------------------------------------------------------------------
# Serve built React SPA assets and product images (local fallback when Cloudinary is unavailable)
frontend_dir = Path(__file__).parent.parent / "frontend"
dist_dir = frontend_dir / "dist"
dist_assets_dir = dist_dir / "assets"
images_dir = frontend_dir / "images"

if dist_assets_dir.exists():
    app.mount("/assets", StaticFiles(directory=str(dist_assets_dir)), name="dist_assets")

if images_dir.exists():
    app.mount("/static/images", StaticFiles(directory=str(images_dir)), name="static_images")

# Serve legacy frontend static assets if present
if (frontend_dir / "css").exists():
    app.mount("/css", StaticFiles(directory=str(frontend_dir / "css")), name="css")

if (frontend_dir / "js").exists():
    app.mount("/js", StaticFiles(directory=str(frontend_dir / "js")), name="js")


# ---------------------------------------------------------------------------
# Frontend SPA Routes & Catch-All
# ---------------------------------------------------------------------------
_RESERVED_404_PREFIXES = ("api", "static", "assets", "css", "js")
_PROD_HIDDEN_DOC_PATHS = {"docs", "redoc", "openapi.json"}


def _resolve_frontend_index() -> Optional[Path]:
    """Return built SPA dist/index.html if present, falling back to frontend/index.html."""
    dist_index = dist_dir / "index.html"
    if dist_index.is_file():
        return dist_index
    fallback_index = frontend_dir / "index.html"
    if fallback_index.is_file():
        return fallback_index
    return None


def _resolve_root_asset(filename: str) -> Optional[Path]:
    """Locate a root-level static file in dist_dir first, then frontend_dir."""
    for base_dir in (dist_dir, frontend_dir):
        candidate = base_dir / filename
        if candidate.is_file():
            return candidate
    return None


def _serve_spa_index(
    *,
    status_code: int = 200,
    missing_message: str = "Frontend index not found.",
    missing_status_code: int = 404,
    legacy_filename: Optional[str] = None,
) -> Response:
    """Serve the React SPA entry point, falling back to legacy HTML only when dist is absent."""
    no_cache_headers = {"Cache-Control": "no-cache, no-store, must-revalidate"}
    dist_index = dist_dir / "index.html"
    if dist_index.is_file():
        return FileResponse(
            str(dist_index),
            media_type="text/html",
            status_code=status_code,
            headers=no_cache_headers,
        )

    if legacy_filename:
        legacy_path = frontend_dir / legacy_filename
        if legacy_path.is_file():
            return FileResponse(
                str(legacy_path),
                media_type="text/html",
                status_code=status_code,
                headers=no_cache_headers,
            )

    index_path = _resolve_frontend_index()
    if index_path is not None:
        return FileResponse(
            str(index_path),
            media_type="text/html",
            status_code=status_code,
            headers=no_cache_headers,
        )

    return JSONResponse({"message": missing_message}, status_code=missing_status_code)


@app.get("/")
async def serve_frontend():
    """Serve the main frontend SPA page."""
    return _serve_spa_index(
        missing_message="Scentice API is running. Frontend not found.",
        missing_status_code=200,
    )


@app.get("/collections")
async def serve_collections():
    """Serve the collections catalog SPA view."""
    return _serve_spa_index()


@app.get("/about")
async def serve_about():
    """Serve the about page SPA view."""
    return _serve_spa_index()


@app.get("/contact")
async def serve_contact():
    """Serve the contact page SPA view."""
    return _serve_spa_index()


@app.get("/policies")
async def serve_policies():
    """Serve the policies page SPA view."""
    return _serve_spa_index()


@app.get("/product")
async def serve_product():
    """Serve the product detail SPA view."""
    return _serve_spa_index(
        missing_message="Product detail page not found.",
        legacy_filename="product.html",
    )


@app.get("/product/{path:path}")
async def serve_product_detail(path: str):
    """Serve the product detail SPA view for /product/:id."""
    return _serve_spa_index(
        missing_message="Product detail page not found.",
        legacy_filename="product.html",
    )


@app.get("/quiz")
async def serve_quiz():
    """Serve the scent finder quiz SPA view."""
    return _serve_spa_index()


@app.get("/checkout")
async def serve_checkout():
    """Serve the checkout SPA view."""
    return _serve_spa_index()


@app.get("/track-order")
async def serve_track_order():
    """Serve the order tracking SPA view."""
    return _serve_spa_index()


_raw_admin_spa_path = os.getenv("ADMIN_SPA_PATH", "/scentice-ops-7x9k").strip() or "/scentice-ops-7x9k"
ADMIN_SPA_PATH = _raw_admin_spa_path if _raw_admin_spa_path.startswith("/") else f"/{_raw_admin_spa_path}"


@app.get(ADMIN_SPA_PATH)
async def serve_admin():
    """Serve the administrative dashboard SPA portal on the obscured route."""
    return _serve_spa_index(
        missing_message="Admin portal not found.",
        legacy_filename="admin.html",
    )


@app.get("/favicon.ico")
async def favicon():
    """Serve favicon if exists."""
    favicon_path = _resolve_root_asset("favicon.ico")
    if favicon_path is not None:
        return FileResponse(str(favicon_path))
    return Response(status_code=204)


@app.get("/manifest.json")
async def manifest():
    """Serve PWA manifest."""
    manifest_path = _resolve_root_asset("manifest.json")
    if manifest_path is not None:
        return FileResponse(str(manifest_path), media_type="application/json")
    return Response(status_code=204)


@app.get("/sw.js")
async def service_worker():
    """Serve service worker from root scope."""
    sw_path = _resolve_root_asset("sw.js")
    if sw_path is not None:
        return FileResponse(
            str(sw_path),
            media_type="application/javascript",
            headers={"Service-Worker-Allowed": "/"},
        )
    return Response(status_code=204)


@app.get("/robots.txt")
async def robots_txt():
    """Serve robots.txt for search engine crawlers."""
    content = """User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/admin/

Sitemap: https://scentice.pk/sitemap.xml
"""
    return Response(content=content, media_type="text/plain")


@app.get("/sitemap.xml")
async def sitemap():
    """Generate dynamic sitemap for SEO."""
    from database import get_db as get_db_gen
    from models import Perfume, Page
    db = next(get_db_gen())
    try:
        perfumes = db.query(Perfume).all()
        pages = db.query(Page).filter(Page.is_published == True).all()
        
        urls = [
            '<url><loc>https://scentice.pk/</loc><priority>1.0</priority></url>',
            '<url><loc>https://scentice.pk/collections</loc><priority>0.8</priority></url>',
        ]
        for p in perfumes:
            product_loc = xml_escape(f"https://scentice.pk/product/{p.id}")
            urls.append(f"<url><loc>{product_loc}</loc><priority>0.7</priority></url>")
        for page in pages:
            page_loc = xml_escape(f"https://scentice.pk{page.route}")
            urls.append(f"<url><loc>{page_loc}</loc><priority>0.6</priority></url>")
        
        xml = '<?xml version="1.0" encoding="UTF-8"?>'
        xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        xml += ''.join(urls)
        xml += '</urlset>'
        
        return Response(content=xml, media_type="application/xml")
    finally:
        db.close()


@app.get("/{path:path}")
async def catch_all(path: str):
    """Catch-all route — protect API/static prefixes with JSON 404, serve SPA 404 for unknown routes."""
    normalized = path.lstrip("/")
    first_segment = normalized.split("/", 1)[0]
    if first_segment in _RESERVED_404_PREFIXES or (
        IS_PRODUCTION and normalized in _PROD_HIDDEN_DOC_PATHS
    ):
        return JSONResponse({"detail": "Not found."}, status_code=404)

    dist_index = dist_dir / "index.html"
    if dist_index.is_file():
        return FileResponse(str(dist_index), media_type="text/html", status_code=404)

    not_found_path = frontend_dir / "404.html"
    if not_found_path.is_file():
        return FileResponse(str(not_found_path), media_type="text/html", status_code=404)
    return JSONResponse(
        {"message": "Page not found."},
        status_code=404
    )


# ---------------------------------------------------------------------------
# Run Server
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    import uvicorn

    # Bind to localhost-only in development to prevent network exposure
    host = "0.0.0.0" if IS_PRODUCTION else "127.0.0.1"

    uvicorn.run(
        "main:app",
        host=host,
        port=PORT,
        reload=False,
        log_level="info"
    )
