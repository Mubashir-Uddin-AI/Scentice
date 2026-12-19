"""
Scentice Database Configuration
SQLAlchemy ORM setup with SQLite (dev/test) / PostgreSQL (production) support.
Switch databases by changing the DATABASE_URL environment variable.
"""

import os
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv

load_dotenv()

SCENTICE_ENV = os.getenv("SCENTICE_ENV", "development").strip().lower()
IS_PRODUCTION = SCENTICE_ENV == "production"
_raw_database_url = os.getenv("DATABASE_URL", "").strip()

if SCENTICE_ENV == "production":
    if not _raw_database_url or _raw_database_url.lower().startswith("sqlite"):
        raise RuntimeError(
            "In production (SCENTICE_ENV=production), DATABASE_URL must be set to a "
            "PostgreSQL connection string (SQLite is not supported in production)."
        )
    DATABASE_URL = _raw_database_url
else:
    DATABASE_URL = _raw_database_url or "sqlite:///./scentice.db"

# Normalize legacy Heroku/Render postgres:// scheme to postgresql:// for SQLAlchemy 2.0
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

# SQLite requires special connect_args for multi-threaded FastAPI
if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False},
        echo=False,
    )
else:
    # PostgreSQL (Docker / Supabase / Neon) — connection pooling with pre-ping
    engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
        echo=False,
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    """Dependency injection for FastAPI route handlers."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_perfumes_description_column() -> None:
    """Safely add perfumes.description column on existing SQLite DBs if missing."""
    try:
        inspector = inspect(engine)
        if not inspector.has_table("perfumes"):
            return
        columns = {col["name"] for col in inspector.get_columns("perfumes")}
        if "description" not in columns:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE perfumes ADD COLUMN description TEXT"))
    except Exception:
        # Non-blocking for non-local/migrated engines handled via Alembic
        pass


def init_db():
    """Create all tables if they don't exist and apply lightweight dev column checks."""
    Base.metadata.create_all(bind=engine)
    if DATABASE_URL.startswith("sqlite"):
        ensure_perfumes_description_column()
