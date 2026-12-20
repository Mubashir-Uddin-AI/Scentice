"""
Scentice Pydantic Schemas
Request/Response validation models with strict Pakistani localization rules.
"""

import re
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator

from security import sanitize_input


# ---------------------------------------------------------------------------
# Perfume Schemas
# ---------------------------------------------------------------------------

class PerfumeResponse(BaseModel):
    """Response model for perfume catalog items."""
    id: int
    name: str
    scent_group: str
    intensity: str
    price_pkr: float
    description: Optional[str] = None
    top_note: str
    heart_note: str
    base_note: str
    image_url: str
    image_url_2: Optional[str] = None
    image_url_3: Optional[str] = None
    longevity_rating: int
    sillage_rating: int
    in_stock: bool = True
    collection_id: Optional[int] = None
    average_rating: Optional[float] = 0.0
    reviews_count: Optional[int] = 0

    class Config:
        from_attributes = True


class AdminPerfumeResponse(PerfumeResponse):
    """Admin response model including exact inventory count."""
    stock_quantity: int = 50


class CollectionResponse(BaseModel):
    """Response model for collections."""
    id: int
    name: str
    description: str
    image_url: Optional[str] = None

    class Config:
        from_attributes = True


class ReviewResponse(BaseModel):
    """Response model for product reviews."""
    id: int
    perfume_id: int
    customer_name: str
    rating: int
    comment: str
    created_at: str

    class Config:
        from_attributes = True

    @field_validator('created_at', mode='before')
    @classmethod
    def serialize_datetime(cls, v):
        if hasattr(v, 'isoformat'):
            return v.isoformat()
        return str(v)


class ReviewCreate(BaseModel):
    """Schema for submitting a new product review."""
    customer_name: str = Field(..., min_length=2, max_length=100)
    rating: int = Field(..., ge=1, le=5)
    comment: str = Field(..., min_length=5, max_length=1000)

    @field_validator("customer_name", "comment", mode="before")
    @classmethod
    def sanitize_review_text(cls, v):
        if isinstance(v, str):
            return sanitize_input(v)
        return v


class PageContentResponse(BaseModel):
    """Response model for page content settings."""
    page_key: str
    title: str
    content_json: str

    class Config:
        from_attributes = True


# ---------------------------------------------------------------------------
# Order Schemas
# ---------------------------------------------------------------------------

class OrderItemCreate(BaseModel):
    """Single item in a checkout request."""
    perfume_id: int = Field(..., gt=0)
    qty: int = Field(..., gt=0, le=10)


class OrderCreate(BaseModel):
    """
    Checkout request payload.
    Frontend sends product IDs + quantities only.
    Backend calculates all prices server-side.
    """
    customer_name: str = Field(..., min_length=2, max_length=100)
    phone: str = Field(..., min_length=11, max_length=11)
    province: str = Field(..., min_length=2, max_length=50)
    city: str = Field(..., min_length=2, max_length=50)
    address: str = Field(..., min_length=5, max_length=500)
    payment_method: str = Field(..., pattern=r'^(COD|WHATSAPP_ONLINE)$')
    payment_txid: Optional[str] = Field(None, max_length=100)
    discount_code: Optional[str] = Field(None, max_length=50)
    items: List[OrderItemCreate] = Field(..., min_length=1)

    @field_validator("customer_name", "address", "province", "city", mode="before")
    @classmethod
    def sanitize_order_text(cls, v):
        if isinstance(v, str):
            return sanitize_input(v)
        return v

    @field_validator("discount_code", mode="before")
    @classmethod
    def normalize_discount_code(cls, v):
        if v is None:
            return None
        if isinstance(v, str):
            cleaned = sanitize_input(v).strip()
            return cleaned if cleaned else None
        return v

    @field_validator('phone')
    @classmethod
    def validate_pakistani_phone(cls, v):
        """Strict Pakistani mobile number validation: 03XXXXXXXXX"""
        if not re.match(r'^(03)[0-9]{9}$', v):
            raise ValueError(
                'Invalid Pakistani mobile number. Must be 11 digits starting with 03 (e.g., 03161744253)'
            )
        return v

    @field_validator('items')
    @classmethod
    def validate_total_quantity(cls, v):
        """Restrict total order volume to max 10 bottles per checkout."""
        total_qty = sum(item.qty for item in v)
        if total_qty > 10:
            raise ValueError(
                f'Maximum 10 bottles per order. You have {total_qty}.'
            )
        if total_qty < 1:
            raise ValueError('Order must contain at least 1 item.')
        return v

    @field_validator('payment_txid')
    @classmethod
    def normalize_optional_txid(cls, v):
        """Normalize optional payment reference strings."""
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned if cleaned else None


class OrderItemResponse(BaseModel):
    """Single item in an order response."""
    perfume_id: int
    perfume_name: str = ""
    qty: int
    unit_price: float

    class Config:
        from_attributes = True


class OrderResponse(BaseModel):
    """Response after successful order placement."""
    order_ref: str
    customer_name: str
    total_payable: float
    discount_amount: float = 0.0
    payment_method: str
    status: str
    items_count: int
    message: str = "Order placed successfully! Save your reference number."


class OrderVerifyResponse(BaseModel):
    """Response for order status verification."""
    order_ref: str
    status: str
    payment_method: str
    total_payable: float
    created_at: str
    items_count: int


# ---------------------------------------------------------------------------
# Coupon Schemas
# ---------------------------------------------------------------------------

class CouponValidateRequest(BaseModel):
    """Request to validate a coupon code."""
    code: str = Field(..., min_length=1, max_length=50)
    subtotal: float = Field(..., gt=0)


class CouponValidateResponse(BaseModel):
    """Response after coupon validation."""
    valid: bool
    code: str
    discount_type: Optional[str] = None
    discount_value: Optional[float] = None
    discount_amount: Optional[float] = None
    message: str


# ---------------------------------------------------------------------------
# Contact Message Schemas
# ---------------------------------------------------------------------------

CONTACT_REASONS = (
    "Order Inquiry",
    "Bulk / Gift Order",
    "Fragrance Recommendation",
    "Return / Exchange",
    "Other",
)


class ContactMessageCreate(BaseModel):
    """Request payload for submitting a customer inquiry via POST /api/contact."""
    name: str = Field(..., min_length=2, max_length=100)
    contact_info: str = Field(..., min_length=5, max_length=150)
    reason: str = Field(..., min_length=2, max_length=100)
    message: str = Field(..., min_length=10, max_length=1000)

    @field_validator("name", "contact_info", "reason", "message", mode="before")
    @classmethod
    def sanitize_contact_fields(cls, v):
        if isinstance(v, str):
            return sanitize_input(v)
        return v

    @field_validator("reason")
    @classmethod
    def validate_contact_reason(cls, v):
        if v not in CONTACT_REASONS:
            raise ValueError(
                f"Invalid reason for contact. Must be one of: {', '.join(CONTACT_REASONS)}"
            )
        return v


class ContactMessageResponse(BaseModel):
    """Response model for saved customer contact messages."""
    id: int
    name: str
    contact_info: str
    reason: str
    message: str
    is_read: bool
    created_at: str

    class Config:
        from_attributes = True

    @field_validator("created_at", mode="before")
    @classmethod
    def serialize_datetime(cls, v):
        if hasattr(v, "isoformat"):
            return v.isoformat()
        return str(v)
