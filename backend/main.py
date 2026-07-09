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
    print("[Scentice] Initializing database...")
    init_db()
    seed_database()
    print("[Scentice] Server ready at http://localhost:8000")
    yield
    print("[Scentice] Shutting down...")


# ---------------------------------------------------------------------------
# FastAPI App
# ---------------------------------------------------------------------------
app = FastAPI(
    title="Scentice API",
    description="Premium Pakistani Perfume E-Commerce Backend",
    version="1.0.0",
    lifespan=lifespan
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
# Security Headers Middleware
# ---------------------------------------------------------------------------
@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    """Append strict security headers to every response."""
    start_time = time.time()
    response = await call_next(request)

    # Content-Security-Policy — blocks unauthorized scripts/styles/media
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline'; "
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

    # Force HTTPS
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

    # Prevent MIME type sniffing
    response.headers["X-Content-Type-Options"] = "nosniff"

    # Referrer Policy
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

    # Permissions Policy — disable sensitive browser features
    response.headers["Permissions-Policy"] = (
        "camera=(), microphone=(), geolocation=(), payment=()"
    )

    # Server timing (strip server info)
    response.headers["X-Powered-By"] = ""
    response.headers["Server"] = "Scentice"

    # Request timing for monitoring
    process_time = time.time() - start_time
    response.headers["X-Process-Time"] = str(round(process_time, 4))

    return response


# ---------------------------------------------------------------------------
# API Routes
# ---------------------------------------------------------------------------
app.include_router(perfumes_router)
app.include_router(orders_router)
app.include_router(admin_router)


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
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8080,
        reload=False,
        log_level="info"
    )
