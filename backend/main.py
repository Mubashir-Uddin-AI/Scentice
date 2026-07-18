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
from contextlib import asynccontextmanager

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

from database import init_db
from routes.perfumes import router as perfumes_router
from routes.orders import router as orders_router
from routes.admin import router as admin_router
from routes.cms import router as cms_router
from seed import seed_database


# ---------------------------------------------------------------------------
# Rate Limiter
# ---------------------------------------------------------------------------
from security import limiter


# ---------------------------------------------------------------------------
# Application Lifespan
# ---------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database and seed data on startup."""
    if os.getenv("SCENTICE_ENV") == "testing":
        print("[Scentice] Skipping database initialization and seeding (testing mode)")
    else:
        print("[Scentice] Initializing database...")
        init_db()
        seed_database()
    print("[Scentice] Server ready at http://localhost:8000")
    yield
    print("[Scentice] Shutting down...")


# ---------------------------------------------------------------------------
# Environment Detection
# ---------------------------------------------------------------------------
IS_PRODUCTION = os.getenv("SCENTICE_ENV", "development").lower() == "production"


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
# CORS Middleware
# ---------------------------------------------------------------------------
ALLOWED_ORIGINS = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:8000,http://127.0.0.1:8000"
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in ALLOWED_ORIGINS],
    allow_credentials=True,
    allow_methods=["GET", "POST"],          # Only methods we actually use
    allow_headers=["Content-Type", "Accept"],
    max_age=3600,
)


# ---------------------------------------------------------------------------
# Request Body Size Limit Middleware (1 MB max)
# ---------------------------------------------------------------------------
MAX_BODY_SIZE = 1 * 1024 * 1024  # 1 MB

@app.middleware("http")
async def limit_request_body(request: Request, call_next):
    content_length = request.headers.get("content-length")
    if content_length and int(content_length) > MAX_BODY_SIZE:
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
        "script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com; "
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
        "font-src 'self' https://fonts.gstatic.com; "
        "img-src 'self' data: https://res.cloudinary.com; "
        "connect-src 'self'; "
        "frame-ancestors 'none'; "
        "base-uri 'self'; "
        "form-action 'self';"
    )

    # Prevent Clickjacking
    response.headers["X-Frame-Options"] = "DENY"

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


# ---------------------------------------------------------------------------
# Static File Serving
# ---------------------------------------------------------------------------
# Serve product images (local fallback when Cloudinary is unavailable)
frontend_dir = Path(__file__).parent.parent / "frontend"
images_dir = frontend_dir / "images"

if images_dir.exists():
    app.mount("/static/images", StaticFiles(directory=str(images_dir)), name="static_images")

# Serve frontend static assets
if (frontend_dir / "css").exists():
    app.mount("/css", StaticFiles(directory=str(frontend_dir / "css")), name="css")

if (frontend_dir / "js").exists():
    app.mount("/js", StaticFiles(directory=str(frontend_dir / "js")), name="js")


# ---------------------------------------------------------------------------
# Frontend Catch-All (serves index.html for all non-API routes)
# ---------------------------------------------------------------------------
@app.get("/")
async def serve_frontend():
    """Serve the main frontend page."""
    index_path = frontend_dir / "index.html"
    if index_path.exists():
        return FileResponse(str(index_path), media_type="text/html")
    return JSONResponse(
        {"message": "Scentice API is running. Frontend not found."},
        status_code=200
    )


@app.get("/product")
async def serve_product():
    """Serve the product detail page."""
    product_path = frontend_dir / "product.html"
    if product_path.exists():
        return FileResponse(str(product_path), media_type="text/html")
    return JSONResponse(
        {"message": "Product detail page not found."},
        status_code=404
    )


@app.get("/admin")
async def serve_admin():
    """Serve the administrative dashboard portal."""
    admin_path = frontend_dir / "admin.html"
    if admin_path.exists():
        return FileResponse(str(admin_path), media_type="text/html")
    return JSONResponse(
        {"message": "Admin portal not found."},
        status_code=404
    )


@app.get("/favicon.ico")
async def favicon():
    """Serve favicon if exists."""
    favicon_path = frontend_dir / "favicon.ico"
    if favicon_path.exists():
        return FileResponse(str(favicon_path))
    return Response(status_code=204)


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
        port=8080,
        reload=False,
        log_level="info"
    )
