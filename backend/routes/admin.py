"""
Scentice Admin API Routes
Handles admin authentication and full CRUD operations on perfumes, collections, orders, reviews, and page content.
"""

import hmac
import hashlib
import math
import threading
import time
import os
import base64
import json
from typing import Optional, List
from decimal import Decimal
from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status, Query
from sqlalchemy.orm import Session, selectinload
from sqlalchemy.exc import IntegrityError
from pydantic import BaseModel, Field, model_validator
from slowapi.util import get_remote_address

from database import get_db, IS_PRODUCTION as _DB_IS_PRODUCTION
from models import (
    Perfume, Collection, Order, OrderItem, Review, PageContent, Coupon,
    ContactMessage, Page, PageComponent, ComponentRegistry,
)
from schemas import AdminPerfumeResponse, ContactMessageResponse
from security import decrypt_pii, sanitize_input, verify_password, limiter

router = APIRouter(prefix="/api/admin", tags=["Admin"])

# ---------------------------------------------------------------------------
# Credential Loading — crash loudly if missing in production
# ---------------------------------------------------------------------------
_secret_key_raw = os.getenv("ADMIN_SECRET_KEY")
_admin_username = os.getenv("ADMIN_USERNAME")
_admin_password_hash = os.getenv("ADMIN_PASSWORD_HASH")

if not _secret_key_raw:
    raise RuntimeError(
        "[SECURITY] ADMIN_SECRET_KEY is missing from environment. "
        "Set it in .env before starting the server."
    )

if not _admin_username:
    raise RuntimeError(
        "[SECURITY] ADMIN_USERNAME is missing from environment. "
        "Set it in .env before starting the server."
    )

if not _admin_password_hash:
    raise RuntimeError(
        "[SECURITY] ADMIN_PASSWORD_HASH is missing from environment. "
        "Generate one with: python -c \"from security import hash_password; print(hash_password('your_password'))\" "
        "and set ADMIN_PASSWORD_HASH in .env."
    )

SECRET_KEY = _secret_key_raw.encode()
ADMIN_USERNAME = _admin_username
ADMIN_PASSWORD_HASH = _admin_password_hash

# ---------------------------------------------------------------------------
# Token Utilities
# ---------------------------------------------------------------------------
# Token validity: 2 hours (reduced from 12h for tighter session control)
TOKEN_EXPIRY_SECONDS = 2 * 3600
ADMIN_COOKIE_NAME = "scentice_admin_session"
IS_PRODUCTION = _DB_IS_PRODUCTION

def generate_token(username: str) -> str:
    expiry = int(time.time()) + TOKEN_EXPIRY_SECONDS
    payload = f"{username}:{expiry}"
    sig = hmac.new(SECRET_KEY, payload.encode(), hashlib.sha256).digest()
    sig_b64 = base64.urlsafe_b64encode(sig).decode().rstrip("=")
    token_raw = f"{payload}:{sig_b64}"
    return base64.urlsafe_b64encode(token_raw.encode()).decode().rstrip("=")

def verify_and_decode_token(token_b64: str) -> Optional[dict]:
    try:
        if not token_b64 or not isinstance(token_b64, str):
            return None
        # Add padding back if missing
        missing_padding = len(token_b64) % 4
        if missing_padding:
            token_b64 += '=' * (4 - missing_padding)
        token_raw = base64.urlsafe_b64decode(token_b64.encode()).decode()
        parts = token_raw.split(":")
        if len(parts) != 3:
            return None
        username, expiry_str, sig_b64 = parts
        if not hmac.compare_digest(username, ADMIN_USERNAME):
            return None
        expiry = int(expiry_str)
        if time.time() > expiry:
            return None
        # Verify signature
        payload = f"{username}:{expiry}"
        expected_sig = hmac.new(SECRET_KEY, payload.encode(), hashlib.sha256).digest()
        # Add padding for expected signature comparison
        sig_padding = len(sig_b64) % 4
        if sig_padding:
            sig_b64 += '=' * (4 - sig_padding)
        actual_sig = base64.urlsafe_b64decode(sig_b64.encode())
        if not hmac.compare_digest(expected_sig, actual_sig):
            return None
        return {"username": username, "expires_at": expiry}
    except Exception:
        return None

def verify_token(token_b64: str) -> bool:
    return verify_and_decode_token(token_b64) is not None

# ---------------------------------------------------------------------------
# Security Dependency
# ---------------------------------------------------------------------------
def require_admin(session_token: Optional[str] = Cookie(None, alias=ADMIN_COOKIE_NAME)) -> dict:
    """Authorize administrative requests using the HttpOnly admin session cookie."""
    if not session_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required."
        )

    admin = verify_and_decode_token(session_token)
    if not admin:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired or invalid token. Please log in again."
        )
    return admin

# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------
class AdminLogin(BaseModel):
    username: str = Field(..., min_length=1, max_length=100)
    password: str = Field(..., min_length=1, max_length=128)

class PerfumeAdminCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    scent_group: str = Field(..., min_length=2, max_length=50)
    intensity: str = Field(..., min_length=2, max_length=50)
    price_pkr: float = Field(..., gt=0)
    description: Optional[str] = Field(None, max_length=2000)
    top_note: str = Field(..., min_length=2, max_length=100)
    heart_note: str = Field(..., min_length=2, max_length=100)
    base_note: str = Field(..., min_length=2, max_length=100)
    image_url: str = Field(..., min_length=2)
    image_url_2: Optional[str] = Field(None, min_length=2)
    image_url_3: Optional[str] = Field(None, min_length=2)
    longevity_rating: int = Field(8, ge=1, le=10)
    sillage_rating: int = Field(8, ge=1, le=10)
    collection_id: Optional[int] = None
    stock_quantity: int = Field(50, ge=0, le=10000)

class CollectionAdminCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: str = Field(..., min_length=2)
    image_url: Optional[str] = None

class PageContentUpdate(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    content_json: str  # Validated as valid JSON in code

class OrderStatusUpdate(BaseModel):
    status: str = Field(..., pattern=r'^(Pending_Verify|Verified|Shipped|Delivered|Cancelled)$')

# ---------------------------------------------------------------------------
# Progressive Per-IP Failed-Login Lockout (In-Memory)
# ---------------------------------------------------------------------------
MAX_FAILED_LOGIN_ATTEMPTS = 5
LOGIN_LOCKOUT_SECONDS = 15 * 60  # 15 minutes

_login_lockout_lock = threading.Lock()
_failed_login_tracker: dict[str, dict[str, float | int]] = {}


def reset_login_lockout() -> None:
    """Clear in-memory failed login lockout state (used by tests for determinism)."""
    with _login_lockout_lock:
        _failed_login_tracker.clear()


# ---------------------------------------------------------------------------
# Authentication endpoints
# ---------------------------------------------------------------------------
@router.post("/login")
@limiter.limit("5/minute")
def login(login_data: AdminLogin, request: Request, response: Response):
    """Authenticate admin credentials and set an HttpOnly signed session cookie."""
    client_ip = get_remote_address(request) or "unknown"
    now = time.time()

    with _login_lockout_lock:
        if len(_failed_login_tracker) > 1000:
            expired_ips = [
                ip for ip, state in _failed_login_tracker.items()
                if float(state.get("locked_until", 0.0)) > 0 and float(state["locked_until"]) <= now
            ]
            for ip in expired_ips:
                _failed_login_tracker.pop(ip, None)

        entry = _failed_login_tracker.get(client_ip)
        if entry:
            locked_until = float(entry.get("locked_until", 0.0))
            if locked_until > now:
                retry_after = max(1, int(math.ceil(locked_until - now)))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Too many failed login attempts. Try again in {retry_after} seconds.",
                    headers={"Retry-After": str(retry_after)},
                )
            if locked_until > 0 and locked_until <= now:
                _failed_login_tracker.pop(client_ip, None)

    username = sanitize_input(login_data.username)
    password = login_data.password

    username_ok = hmac.compare_digest(username, ADMIN_USERNAME)
    password_ok = verify_password(password, ADMIN_PASSWORD_HASH)
    if not (username_ok and password_ok):
        with _login_lockout_lock:
            current = _failed_login_tracker.get(client_ip)
            failures = int(current.get("failures", 0)) + 1 if current else 1
            locked_until = (
                now + LOGIN_LOCKOUT_SECONDS if failures >= MAX_FAILED_LOGIN_ATTEMPTS else 0.0
            )
            _failed_login_tracker[client_ip] = {
                "failures": failures,
                "locked_until": locked_until,
            }
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password"
        )

    with _login_lockout_lock:
        _failed_login_tracker.pop(client_ip, None)

    token = generate_token(username)
    response.set_cookie(
        key=ADMIN_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=IS_PRODUCTION,
        samesite="lax",
        max_age=TOKEN_EXPIRY_SECONDS,
        path="/api",
    )
    return {"message": "Authenticated successfully", "username": username}

@router.post("/logout")
def logout(response: Response):
    """Clear the HttpOnly admin session cookie."""
    response.delete_cookie(
        key=ADMIN_COOKIE_NAME,
        path="/api",
        httponly=True,
        secure=IS_PRODUCTION,
        samesite="lax",
    )
    return {"message": "Logged out successfully"}

@router.get("/me")
def get_current_admin(admin: dict = Depends(require_admin)):
    """Return authenticated admin identity and session expiry."""
    return {
        "authenticated": True,
        "username": admin["username"],
        "expires_at": admin["expires_at"],
    }

@router.get("/verify")
def verify(admin: dict = Depends(require_admin)):
    """Check if the admin session cookie is valid."""
    return {"status": "authorized"}

# ---------------------------------------------------------------------------
# Dashboard Analytics
# ---------------------------------------------------------------------------
@router.get("/dashboard")
def get_dashboard_stats(db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    """Retrieve overview metrics for the admin landing dashboard."""
    total_perfumes = db.query(Perfume).count()
    total_collections = db.query(Collection).count()
    total_orders = db.query(Order).count()
    pending_orders = db.query(Order).filter(Order.status == "Pending_Verify").count()
    
    completed_orders = db.query(Order).filter(Order.status == "Delivered").all()
    total_sales = sum(float(order.total_payable) for order in completed_orders)
    
    return {
        "perfumes_count": total_perfumes,
        "collections_count": total_collections,
        "orders_count": total_orders,
        "pending_verifications": pending_orders,
        "total_sales_pkr": total_sales
    }

# ---------------------------------------------------------------------------
# Perfume CRUD
# ---------------------------------------------------------------------------
@router.get("/perfumes", response_model=List[AdminPerfumeResponse])
def admin_list_perfumes(db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    return db.query(Perfume).options(selectinload(Perfume.reviews)).all()

@router.post("/perfumes", response_model=AdminPerfumeResponse)
def admin_create_perfume(data: PerfumeAdminCreate, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    # Check if collection exists if id is provided
    if data.collection_id:
        collection = db.query(Collection).filter(Collection.id == data.collection_id).first()
        if not collection:
            raise HTTPException(status_code=404, detail="Collection not found")
            
    perfume = Perfume(
        name=sanitize_input(data.name),
        scent_group=sanitize_input(data.scent_group),
        intensity=sanitize_input(data.intensity),
        price_pkr=Decimal(str(data.price_pkr)),
        description=sanitize_input(data.description) if data.description and data.description.strip() else None,
        top_note=sanitize_input(data.top_note),
        heart_note=sanitize_input(data.heart_note),
        base_note=sanitize_input(data.base_note),
        image_url=sanitize_input(data.image_url),
        image_url_2=sanitize_input(data.image_url_2) if data.image_url_2 else None,
        image_url_3=sanitize_input(data.image_url_3) if data.image_url_3 else None,
        longevity_rating=data.longevity_rating,
        sillage_rating=data.sillage_rating,
        collection_id=data.collection_id,
        stock_quantity=data.stock_quantity
    )
    db.add(perfume)
    db.commit()
    db.refresh(perfume)
    return perfume

@router.put("/perfumes/{id}", response_model=AdminPerfumeResponse)
def admin_update_perfume(id: int, data: PerfumeAdminCreate, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    perfume = db.query(Perfume).filter(Perfume.id == id).first()
    if not perfume:
        raise HTTPException(status_code=404, detail="Perfume not found")
        
    if data.collection_id:
        collection = db.query(Collection).filter(Collection.id == data.collection_id).first()
        if not collection:
            raise HTTPException(status_code=404, detail="Collection not found")
            
    perfume.name = sanitize_input(data.name)
    perfume.scent_group = sanitize_input(data.scent_group)
    perfume.intensity = sanitize_input(data.intensity)
    perfume.price_pkr = Decimal(str(data.price_pkr))
    perfume.description = (
        sanitize_input(data.description)
        if data.description and data.description.strip()
        else None
    )
    perfume.top_note = sanitize_input(data.top_note)
    perfume.heart_note = sanitize_input(data.heart_note)
    perfume.base_note = sanitize_input(data.base_note)
    perfume.image_url = sanitize_input(data.image_url)
    perfume.image_url_2 = sanitize_input(data.image_url_2) if data.image_url_2 else None
    perfume.image_url_3 = sanitize_input(data.image_url_3) if data.image_url_3 else None
    perfume.longevity_rating = data.longevity_rating
    perfume.sillage_rating = data.sillage_rating
    perfume.collection_id = data.collection_id
    perfume.stock_quantity = data.stock_quantity
    
    db.commit()
    db.refresh(perfume)
    return perfume

@router.delete("/perfumes/{id}")
def admin_delete_perfume(id: int, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    perfume = db.query(Perfume).filter(Perfume.id == id).first()
    if not perfume:
        raise HTTPException(status_code=404, detail="Perfume not found")
    try:
        db.delete(perfume)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Cannot delete perfume referenced by existing orders."
        )
    return {"message": f"Successfully deleted perfume {id}"}

# ---------------------------------------------------------------------------
# Collection CRUD
# ---------------------------------------------------------------------------
@router.get("/collections")
def admin_list_collections(db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    return db.query(Collection).all()

@router.post("/collections")
def admin_create_collection(data: CollectionAdminCreate, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    name_sanitized = sanitize_input(data.name)
    existing = db.query(Collection).filter(Collection.name == name_sanitized).first()
    if existing:
        raise HTTPException(status_code=400, detail="Collection with this name already exists")
        
    collection = Collection(
        name=name_sanitized,
        description=sanitize_input(data.description),
        image_url=sanitize_input(data.image_url) if data.image_url else None
    )
    db.add(collection)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Collection with this name already exists")
    db.refresh(collection)
    return collection

@router.put("/collections/{id}")
def admin_update_collection(id: int, data: CollectionAdminCreate, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    collection = db.query(Collection).filter(Collection.id == id).first()
    if not collection:
        raise HTTPException(status_code=404, detail="Collection not found")
        
    collection.name = sanitize_input(data.name)
    collection.description = sanitize_input(data.description)
    collection.image_url = sanitize_input(data.image_url) if data.image_url else None
    
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Collection with this name already exists")
    db.refresh(collection)
    return collection

@router.delete("/collections/{id}")
def admin_delete_collection(id: int, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    collection = db.query(Collection).filter(Collection.id == id).first()
    if not collection:
        raise HTTPException(status_code=404, detail="Collection not found")
        
    # Unlink perfumes (set their collection_id to null)
    db.query(Perfume).filter(Perfume.collection_id == id).update({"collection_id": None})
    
    db.delete(collection)
    db.commit()
    return {"message": f"Successfully deleted collection {id}"}

# ---------------------------------------------------------------------------
# Pages Content CRUD
# ---------------------------------------------------------------------------
@router.put("/pages/{page_key}")
def admin_update_page(page_key: str, data: PageContentUpdate, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    page_key = sanitize_input(page_key)
    if page_key not in ('about', 'contact', 'policies'):
        raise HTTPException(status_code=400, detail="Invalid page key")

    sanitized_title = sanitize_input(data.title)
    if len(sanitized_title) < 2:
        raise HTTPException(status_code=422, detail="Page title must be at least 2 characters.")

    # Validate content_json as a valid JSON object (do not run nh3 on JSON strings to preserve '&' and URLs)
    try:
        parsed_content = json.loads(data.content_json)
    except ValueError:
        raise HTTPException(status_code=400, detail="content_json must be valid JSON")
    if not isinstance(parsed_content, dict):
        raise HTTPException(status_code=400, detail="content_json must be a JSON object")

    # Remove legacy map_embed if present on contact content
    if page_key == "contact":
        parsed_content.pop("map_embed", None)
    content_to_store = json.dumps(parsed_content)

    page = db.query(PageContent).filter(PageContent.page_key == page_key).first()
    if not page:
        page = PageContent(page_key=page_key, title=sanitized_title, content_json=content_to_store)
        db.add(page)
    else:
        page.title = sanitized_title
        page.content_json = content_to_store

    # Keep /contact layout CONTACT component in sync with PageContent('contact')
    if page_key == "contact":
        contact_page = db.query(Page).filter(Page.route == "/contact").first()
        contact_reg = db.query(ComponentRegistry).filter(ComponentRegistry.name == "CONTACT").first()
        if contact_page and contact_reg:
            contact_comp = (
                db.query(PageComponent)
                .filter(
                    PageComponent.page_id == contact_page.id,
                    PageComponent.component_id == contact_reg.id,
                )
                .first()
            )
            if contact_comp:
                contact_comp.content_json = content_to_store

    db.commit()
    db.refresh(page)
    return page

# ---------------------------------------------------------------------------
# Coupon Management
# ---------------------------------------------------------------------------
class CouponCreate(BaseModel):
    code: str = Field(..., min_length=2, max_length=50)
    discount_type: str = Field(..., pattern=r'^(percentage|fixed)$')
    discount_value: float = Field(..., gt=0)
    min_order_amount: float = Field(0, ge=0)
    max_uses: int = Field(100, ge=1)
    is_active: bool = True

    @model_validator(mode="after")
    def validate_percentage_cap(self):
        if self.discount_type == "percentage" and self.discount_value > 100:
            raise ValueError("Percentage discount cannot exceed 100.")
        return self

@router.get("/coupons")
def admin_list_coupons(db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    """List all coupons."""
    coupons = db.query(Coupon).all()
    return [{
        "id": c.id, "code": c.code, "discount_type": c.discount_type,
        "discount_value": float(c.discount_value), "min_order_amount": float(c.min_order_amount),
        "max_uses": c.max_uses, "current_uses": c.current_uses, "is_active": c.is_active,
        "expires_at": c.expires_at.isoformat() if c.expires_at else None,
        "created_at": c.created_at.isoformat() if c.created_at else None
    } for c in coupons]

@router.post("/coupons")
def admin_create_coupon(data: CouponCreate, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    """Create a new coupon."""
    coupon = Coupon(
        code=sanitize_input(data.code).upper(),
        discount_type=data.discount_type,
        discount_value=data.discount_value,
        min_order_amount=data.min_order_amount,
        max_uses=data.max_uses,
        is_active=data.is_active
    )
    db.add(coupon)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail=f"Coupon '{coupon.code}' already exists.")
    db.refresh(coupon)
    return {"message": f"Coupon '{coupon.code}' created.", "id": coupon.id}

@router.delete("/coupons/{coupon_id}")
def admin_delete_coupon(coupon_id: int, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    """Delete a coupon."""
    coupon = db.query(Coupon).filter(Coupon.id == coupon_id).first()
    if not coupon:
        raise HTTPException(status_code=404, detail="Coupon not found")
    db.delete(coupon)
    db.commit()
    return {"message": f"Coupon '{coupon.code}' deleted."}

# ---------------------------------------------------------------------------
# Order Management (with PII Decryption)
# ---------------------------------------------------------------------------
@router.get("/orders")
def admin_list_orders(
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin)
):
    """Retrieve all orders, fully decrypting encrypted customer phone and address data."""
    orders = db.query(Order).order_by(Order.created_at.desc()).offset((page - 1) * limit).limit(limit).all()
    
    decrypted_orders = []
    for order in orders:
        try:
            phone_decrypted = decrypt_pii(order.phone)
        except Exception:
            phone_decrypted = "[Decryption Failed]"
            
        try:
            address_decrypted = decrypt_pii(order.address)
        except Exception:
            address_decrypted = "[Decryption Failed]"
            
        items = []
        for item in order.items:
            items.append({
                "perfume_id": item.perfume_id,
                "perfume_name": item.perfume.name if item.perfume else f"Unknown ({item.perfume_id})",
                "qty": item.qty,
                "unit_price": float(item.unit_price)
            })
            
        decrypted_orders.append({
            "id": order.id,
            "order_ref": order.order_ref,
            "customer_name": order.customer_name,
            "phone": phone_decrypted,
            "province": order.province,
            "city": order.city,
            "address": address_decrypted,
            "payment_method": order.payment_method,
            "payment_txid": order.payment_txid,
            "total_payable": float(order.total_payable),
            "status": order.status,
            "created_at": order.created_at.isoformat() if order.created_at else "",
            "items": items
        })
        
    return decrypted_orders

@router.put("/orders/{id}/status")
def admin_update_order_status(id: int, data: OrderStatusUpdate, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    try:
        order = db.query(Order).filter(Order.id == id).with_for_update().first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")

        previous_status = order.status
        next_status = data.status

        # Aggregate line-item quantities by perfume_id
        qty_by_id: dict[int, int] = {}
        for item in order.items:
            qty_by_id[item.perfume_id] = qty_by_id.get(item.perfume_id, 0) + item.qty

        if previous_status != "Cancelled" and next_status == "Cancelled" and qty_by_id:
            sorted_ids = sorted(qty_by_id.keys())
            perfumes = (
                db.query(Perfume)
                .filter(Perfume.id.in_(sorted_ids))
                .order_by(Perfume.id.asc())
                .with_for_update()
                .all()
            )
            for perfume in perfumes:
                perfume.stock_quantity += qty_by_id[perfume.id]
        elif previous_status == "Cancelled" and next_status != "Cancelled" and qty_by_id:
            sorted_ids = sorted(qty_by_id.keys())
            perfumes = (
                db.query(Perfume)
                .filter(Perfume.id.in_(sorted_ids))
                .order_by(Perfume.id.asc())
                .with_for_update()
                .all()
            )
            perfume_map = {p.id: p for p in perfumes}
            for pid in sorted_ids:
                perfume = perfume_map.get(pid)
                if not perfume:
                    raise HTTPException(
                        status_code=422,
                        detail=f"Cannot reopen order: perfume with ID {pid} no longer exists."
                    )
                if perfume.stock_quantity < qty_by_id[pid]:
                    raise HTTPException(
                        status_code=422,
                        detail=f"Cannot reopen order: insufficient stock for \"{perfume.name}\". Available: {perfume.stock_quantity}"
                    )
            for pid in sorted_ids:
                perfume_map[pid].stock_quantity -= qty_by_id[pid]

        order.status = next_status
        db.commit()
        db.refresh(order)
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise

    return {"message": f"Order status updated to {next_status}"}

@router.delete("/orders/{id}")
def admin_delete_order(id: int, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    order = db.query(Order).filter(Order.id == id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
        
    db.delete(order)
    db.commit()
    return {"message": f"Successfully deleted order {id}"}

# ---------------------------------------------------------------------------
# Review Moderation
# ---------------------------------------------------------------------------
@router.delete("/reviews/{id}")
def admin_delete_review(id: int, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    review = db.query(Review).filter(Review.id == id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    
    db.delete(review)
    db.commit()
    return {"message": f"Successfully deleted review {id}"}


# ---------------------------------------------------------------------------
# Contact Message Management
# ---------------------------------------------------------------------------
class MessageReadUpdate(BaseModel):
    is_read: bool = True


@router.get("/messages", response_model=List[ContactMessageResponse])
def admin_list_messages(db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    """Retrieve all customer contact inquiries, newest first."""
    return (
        db.query(ContactMessage)
        .order_by(ContactMessage.created_at.desc(), ContactMessage.id.desc())
        .all()
    )


@router.put("/messages/{id}/read", response_model=ContactMessageResponse)
def admin_mark_message_read(
    id: int,
    data: Optional[MessageReadUpdate] = None,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    """Mark a contact message as read (or unread when is_read=false)."""
    msg = db.query(ContactMessage).filter(ContactMessage.id == id).first()
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")
    msg.is_read = True if data is None else data.is_read
    db.commit()
    db.refresh(msg)
    return msg


@router.delete("/messages/{id}")
def admin_delete_message(id: int, db: Session = Depends(get_db), admin: dict = Depends(require_admin)):
    """Permanently delete a customer contact inquiry."""
    msg = db.query(ContactMessage).filter(ContactMessage.id == id).first()
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")
    db.delete(msg)
    db.commit()
    return {"message": f"Successfully deleted message {id}"}
