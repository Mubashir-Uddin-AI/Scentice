"""
Scentice Order API Routes
POST /api/orders — Process checkout with server-side price calculation.
GET /api/orders/verify/{reference_id} — Order status lookup.
"""

from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from database import get_db
from models import Perfume, Order, OrderItem, Coupon
from schemas import OrderCreate, OrderResponse, OrderVerifyResponse
from security import (
    encrypt_pii, sanitize_input, generate_order_ref,
    validate_phone, validate_province_city, limiter
)

router = APIRouter(prefix="/api", tags=["Orders"])

# Shipping constants (PKR)
SHIPPING_FEE = Decimal("200.00")
FREE_SHIPPING_THRESHOLD = Decimal("5000.00")


@router.post("/orders", response_model=OrderResponse)
@limiter.limit("5/minute")
def create_order(
    order_data: OrderCreate,
    request: Request,
    db: Session = Depends(get_db)
):
    """
    Process a checkout request.

    Security measures:
    1. Price is recalculated server-side from the database — frontend totals are NEVER trusted.
    2. Order volume is capped at 10 bottles per checkout.
    3. Phone number is validated against Pakistani mobile format.
    4. PII fields (phone, address) are encrypted before database write.
    5. All string inputs are sanitized against XSS/injection.
    """

    # --- Step 1: Sanitize all string inputs ---
    customer_name = sanitize_input(order_data.customer_name)
    phone_raw = sanitize_input(order_data.phone)
    province = sanitize_input(order_data.province)
    city = sanitize_input(order_data.city)
    address_raw = sanitize_input(order_data.address)
    payment_method = sanitize_input(order_data.payment_method)
    payment_txid = None

    # --- Step 2: Validate phone number (post-sanitization) ---
    if not validate_phone(phone_raw):
        raise HTTPException(
            status_code=422,
            detail="Invalid Pakistani mobile number. Must be 11 digits starting with 03."
        )

    # --- Step 3: Validate province/city combination ---
    if not validate_province_city(province, city):
        raise HTTPException(
            status_code=422,
            detail=f"Invalid city '{city}' for province '{province}'."
        )

    # --- Step 4: Validate payment method requirements ---
    valid_methods = {"COD"}
    if payment_method not in valid_methods:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid payment method. Must be one of: {', '.join(sorted(valid_methods))}"
        )

    # --- Step 5: Aggregate quantities and execute transactional checkout ---
    total_qty = sum(item.qty for item in order_data.items)
    if total_qty > 10:
        raise HTTPException(
            status_code=422,
            detail="Maximum 10 bottles per order."
        )

    qty_by_id = {}
    for item in order_data.items:
        qty_by_id[item.perfume_id] = qty_by_id.get(item.perfume_id, 0) + item.qty

    subtotal = Decimal("0.00")
    order_items_data = []
    discount_code_input = sanitize_input(order_data.discount_code).upper() if order_data.discount_code else None
    if discount_code_input == "":
        discount_code_input = None

    try:
        # Lock requested perfume rows in deterministic sorted ID order to prevent deadlocks and stock races
        perfume_ids = sorted(qty_by_id.keys())
        perfumes = (
            db.query(Perfume)
            .filter(Perfume.id.in_(perfume_ids))
            .order_by(Perfume.id.asc())
            .with_for_update()
            .all()
        )
        perfume_map = {perfume.id: perfume for perfume in perfumes}

        # Verify every requested perfume exists and has sufficient stock for the aggregated quantity
        for pid in perfume_ids:
            perfume = perfume_map.get(pid)
            if not perfume:
                raise HTTPException(
                    status_code=404,
                    detail=f"Perfume with ID {pid} not found."
                )
            if perfume.stock_quantity < qty_by_id[pid]:
                raise HTTPException(
                    status_code=422,
                    detail=f"\"{perfume.name}\" is out of stock or has insufficient quantity. Available: {perfume.stock_quantity}"
                )

        # Build order line items, compute subtotal server-side, and deduct stock on locked ORM objects
        for item in order_data.items:
            perfume = perfume_map[item.perfume_id]
            unit_price = Decimal(str(perfume.price_pkr))
            subtotal += unit_price * item.qty
            order_items_data.append({
                "perfume_id": perfume.id,
                "qty": item.qty,
                "unit_price": float(unit_price)
            })

        for pid in perfume_ids:
            perfume_map[pid].stock_quantity -= qty_by_id[pid]

        # Calculate shipping
        shipping = Decimal("0.00") if subtotal >= FREE_SHIPPING_THRESHOLD else SHIPPING_FEE

        # --- Step 5b: Apply discount code if provided (strict rejection + row-locked) ---
        discount_amount = Decimal("0.00")
        applied_discount_code = None
        if discount_code_input:
            coupon = (
                db.query(Coupon)
                .filter(Coupon.code == discount_code_input)
                .with_for_update()
                .first()
            )
            if not coupon or not coupon.is_active:
                raise HTTPException(
                    status_code=422,
                    detail="Invalid or inactive coupon code."
                )
            if coupon.current_uses >= coupon.max_uses:
                raise HTTPException(
                    status_code=422,
                    detail="This coupon has been fully redeemed."
                )
            if coupon.expires_at and datetime.utcnow() > coupon.expires_at:
                raise HTTPException(
                    status_code=422,
                    detail="This coupon has expired."
                )
            if subtotal < Decimal(str(coupon.min_order_amount)):
                raise HTTPException(
                    status_code=422,
                    detail=f"Minimum order of PKR {int(coupon.min_order_amount)} required for this coupon."
                )
            if coupon.discount_type == 'percentage':
                discount_amount = subtotal * Decimal(str(coupon.discount_value)) / Decimal("100")
            else:
                discount_amount = Decimal(str(coupon.discount_value))
            discount_amount = min(discount_amount, subtotal)
            coupon.current_uses += 1
            applied_discount_code = coupon.code

        total_payable = subtotal + shipping - discount_amount

        # --- Step 6: Generate unique order reference ---
        order_ref = generate_order_ref()
        while db.query(Order).filter(Order.order_ref == order_ref).first():
            order_ref = generate_order_ref()

        # --- Step 7: Encrypt PII before database write ---
        encrypted_phone = encrypt_pii(phone_raw)
        encrypted_address = encrypt_pii(address_raw)

        # --- Step 8: Create order record ---
        new_order = Order(
            order_ref=order_ref,
            customer_name=customer_name,
            phone=encrypted_phone,
            province=province,
            city=city,
            address=encrypted_address,
            payment_method=payment_method,
            payment_txid=payment_txid,
            total_payable=float(total_payable),
            discount_amount=float(discount_amount),
            discount_code=applied_discount_code,
            status="Pending_Verify"
        )
        db.add(new_order)
        db.flush()  # Get the order ID

        # --- Step 9: Create order items ---
        for item_data in order_items_data:
            order_item = OrderItem(
                order_id=new_order.id,
                **item_data
            )
            db.add(order_item)

        db.commit()
        db.refresh(new_order)
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise

    return OrderResponse(
        order_ref=new_order.order_ref,
        customer_name=customer_name,
        total_payable=float(total_payable),
        discount_amount=float(discount_amount),
        payment_method=payment_method,
        status=new_order.status,
        items_count=len(order_items_data),
        message=f"Order placed successfully! Your reference: {order_ref}. Save this number to track your order."
    )


@router.get("/orders/verify/{reference_id}", response_model=OrderVerifyResponse)
@limiter.limit("10/minute")
def verify_order(reference_id: str, request: Request, db: Session = Depends(get_db)):
    """
    Look up an order by its reference ID.
    Allows users and admin to check order verification or delivery status.
    """
    # Sanitize input
    reference_id = sanitize_input(reference_id)

    order = db.query(Order).filter(Order.order_ref == reference_id).first()
    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found. Please check your reference number."
        )

    return OrderVerifyResponse(
        order_ref=order.order_ref,
        status=order.status,
        payment_method=order.payment_method,
        total_payable=float(order.total_payable),
        created_at=order.created_at.isoformat() if order.created_at else "",
        items_count=len(order.items)
    )


@router.get("/shipping-info")
@limiter.limit("20/minute")
def get_shipping_info(request: Request):
    """Return shipping fee and free shipping threshold."""
    return {
        "shipping_fee": float(SHIPPING_FEE),
        "free_shipping_threshold": float(FREE_SHIPPING_THRESHOLD),
        "currency": "PKR"
    }
