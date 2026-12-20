"""
Scentice Perfume API Routes
GET /api/perfumes — Retrieves active catalog with filtering.
GET /api/collections — Retrieves all collections.
GET /api/pages/{page_key} — Retrieves About/Contact/Policies contents.
"""

from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException, Request
from sqlalchemy import func
from sqlalchemy.orm import Session

from database import get_db
from models import Perfume, Collection, PageContent, Review, Coupon
from schemas import PerfumeResponse, CollectionResponse, PageContentResponse, ReviewResponse, ReviewCreate, CouponValidateRequest, CouponValidateResponse
from security import PROVINCE_CITY_MAP, sanitize_input, limiter

router = APIRouter(prefix="/api", tags=["Perfumes"])


def _review_stats_subquery(db: Session):
    """SQL aggregation subquery computing avg rating and count per perfume."""
    return (
        db.query(
            Review.perfume_id.label("perfume_id"),
            func.avg(Review.rating).label("avg_rating"),
            func.count(Review.id).label("reviews_count"),
        )
        .group_by(Review.perfume_id)
        .subquery()
    )


def _serialize_perfume(
    perfume: Perfume,
    avg_rating: Optional[float],
    reviews_count: Optional[int],
) -> PerfumeResponse:
    """Build PerfumeResponse from SQL-aggregated review stats without lazy-loading reviews."""
    return PerfumeResponse(
        id=perfume.id,
        name=perfume.name,
        scent_group=perfume.scent_group,
        intensity=perfume.intensity,
        price_pkr=float(perfume.price_pkr),
        description=perfume.description,
        top_note=perfume.top_note,
        heart_note=perfume.heart_note,
        base_note=perfume.base_note,
        image_url=perfume.image_url,
        image_url_2=perfume.image_url_2,
        image_url_3=perfume.image_url_3,
        longevity_rating=perfume.longevity_rating,
        sillage_rating=perfume.sillage_rating,
        in_stock=bool(perfume.stock_quantity > 0),
        collection_id=perfume.collection_id,
        average_rating=round(float(avg_rating), 1) if avg_rating is not None else 0.0,
        reviews_count=int(reviews_count) if reviews_count is not None else 0,
    )


@router.get("/perfumes", response_model=list[PerfumeResponse])
@limiter.limit("30/minute")
def get_perfumes(
    request: Request,
    scent_group: Optional[str] = Query(None, description="Filter by scent group"),
    intensity: Optional[str] = Query(None, description="Filter by intensity"),
    collection_id: Optional[int] = Query(None, description="Filter by collection ID"),
    min_price: Optional[float] = Query(None, ge=0, description="Minimum price (PKR)"),
    max_price: Optional[float] = Query(None, ge=0, description="Maximum price (PKR)"),
    sort_by: Optional[str] = Query(None, description="Sort by: price_asc, price_desc, name, rating, newest"),
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(50, ge=1, le=100, description="Items per page"),
    db: Session = Depends(get_db)
):
    """
    Retrieve the active perfume catalog.
    Returns prices in PKR, CDN-hosted image URLs, and scent notes.
    """
    stats = _review_stats_subquery(db)
    query = (
        db.query(Perfume, stats.c.avg_rating, stats.c.reviews_count)
        .outerjoin(stats, Perfume.id == stats.c.perfume_id)
    )

    if scent_group:
        query = query.filter(Perfume.scent_group == scent_group)
    if intensity:
        query = query.filter(Perfume.intensity == intensity)
    if collection_id:
        query = query.filter(Perfume.collection_id == collection_id)
    if min_price is not None:
        query = query.filter(Perfume.price_pkr >= min_price)
    if max_price is not None:
        query = query.filter(Perfume.price_pkr <= max_price)

    # Sorting
    if sort_by == 'price_asc':
        query = query.order_by(Perfume.price_pkr.asc())
    elif sort_by == 'price_desc':
        query = query.order_by(Perfume.price_pkr.desc())
    elif sort_by == 'name':
        query = query.order_by(Perfume.name.asc())
    elif sort_by == 'rating':
        query = query.order_by(func.coalesce(stats.c.avg_rating, 0).desc(), Perfume.id.asc())
    elif sort_by == 'newest':
        query = query.order_by(Perfume.id.desc())

    rows = query.offset((page - 1) * limit).limit(limit).all()
    return [_serialize_perfume(p, avg, cnt) for p, avg, cnt in rows]


@router.get("/perfumes/search", response_model=list[PerfumeResponse])
@limiter.limit("30/minute")
def search_perfumes(
    request: Request,
    q: str = Query(..., min_length=1, max_length=100, description="Search query"),
    db: Session = Depends(get_db)
):
    """Search perfumes by name, scent group, intensity, description, or notes."""
    cleaned = (
        sanitize_input(q)
        .replace("\\", "\\\\")
        .replace("%", "\\%")
        .replace("_", "\\_")
    )
    if not cleaned:
        return []
    search_term = f"%{cleaned}%"
    stats = _review_stats_subquery(db)
    rows = (
        db.query(Perfume, stats.c.avg_rating, stats.c.reviews_count)
        .outerjoin(stats, Perfume.id == stats.c.perfume_id)
        .filter(
            (Perfume.name.ilike(search_term, escape="\\")) |
            (Perfume.scent_group.ilike(search_term, escape="\\")) |
            (Perfume.intensity.ilike(search_term, escape="\\")) |
            (Perfume.description.ilike(search_term, escape="\\")) |
            (Perfume.top_note.ilike(search_term, escape="\\")) |
            (Perfume.heart_note.ilike(search_term, escape="\\")) |
            (Perfume.base_note.ilike(search_term, escape="\\"))
        )
        .limit(50)
        .all()
    )
    return [_serialize_perfume(p, avg, cnt) for p, avg, cnt in rows]


@router.get("/collections", response_model=list[CollectionResponse])
def get_collections(db: Session = Depends(get_db)):
    """Retrieve all fragrance collections."""
    return db.query(Collection).all()


@router.get("/pages/{page_key}", response_model=PageContentResponse)
def get_page_content(page_key: str, db: Session = Depends(get_db)):
    """Retrieve dynamic page content for About, Contact, or Policies."""
    page_key = sanitize_input(page_key)
    page = db.query(PageContent).filter(PageContent.page_key == page_key).first()
    if not page:
        raise HTTPException(status_code=404, detail="Page content not found")
    return page


@router.get("/perfumes/{id}/related", response_model=list[PerfumeResponse])
def get_related_perfumes(id: int, db: Session = Depends(get_db)):
    """Get related perfumes based on same scent group, excluding current."""
    perfume = db.query(Perfume).filter(Perfume.id == id).first()
    if not perfume:
        raise HTTPException(status_code=404, detail="Perfume not found")

    stats = _review_stats_subquery(db)
    related_rows = (
        db.query(Perfume, stats.c.avg_rating, stats.c.reviews_count)
        .outerjoin(stats, Perfume.id == stats.c.perfume_id)
        .filter(
            Perfume.scent_group == perfume.scent_group,
            Perfume.id != id,
        )
        .limit(4)
        .all()
    )

    # If not enough in same group, fill from other groups
    if len(related_rows) < 4:
        existing_ids = [r[0].id for r in related_rows]
        more_query = (
            db.query(Perfume, stats.c.avg_rating, stats.c.reviews_count)
            .outerjoin(stats, Perfume.id == stats.c.perfume_id)
            .filter(Perfume.id != id)
        )
        if existing_ids:
            more_query = more_query.filter(~Perfume.id.in_(existing_ids))
        related_rows.extend(more_query.limit(4 - len(related_rows)).all())

    return [_serialize_perfume(p, avg, cnt) for p, avg, cnt in related_rows]


@router.get("/perfumes/{id}/schema")
def get_perfume_schema(id: int, db: Session = Depends(get_db)):
    """Return JSON-LD structured data for a specific perfume (SEO)."""
    perfume = db.query(Perfume).filter(Perfume.id == id).first()
    if not perfume:
        raise HTTPException(status_code=404, detail="Perfume not found")

    agg_row = (
        db.query(func.avg(Review.rating), func.count(Review.id))
        .filter(Review.perfume_id == id)
        .first()
    )
    avg_rating = round(float(agg_row[0]), 1) if agg_row and agg_row[0] is not None else 0.0
    review_count = int(agg_row[1]) if agg_row and agg_row[1] is not None else 0
    
    description_text = (
        perfume.description.strip()
        if perfume.description and perfume.description.strip()
        else f"{perfume.name} - {perfume.intensity} fragrance with notes of {perfume.top_note}, {perfume.heart_note}, and {perfume.base_note}."
    )

    schema = {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": perfume.name,
        "description": description_text,
        "brand": {
            "@type": "Brand",
            "name": "Scentice"
        },
        "category": perfume.scent_group,
        "image": perfume.image_url,
        "offers": {
            "@type": "Offer",
            "priceCurrency": "PKR",
            "price": float(perfume.price_pkr),
            "availability": "https://schema.org/InStock" if perfume.stock_quantity > 0 else "https://schema.org/OutOfStock",
            "seller": {
                "@type": "Organization",
                "name": "Scentice"
            }
        }
    }
    
    if review_count > 0:
        schema["aggregateRating"] = {
            "@type": "AggregateRating",
            "ratingValue": avg_rating,
            "reviewCount": review_count,
            "bestRating": 5,
            "worstRating": 1
        }
    
    return schema


@router.get("/perfumes/{id}/reviews", response_model=list[ReviewResponse])
def get_perfume_reviews(
    id: int,
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(50, ge=1, le=100, description="Reviews per page"),
    db: Session = Depends(get_db),
):
    """Retrieve paginated reviews for a specific perfume."""
    perfume = db.query(Perfume.id).filter(Perfume.id == id).first()
    if not perfume:
        raise HTTPException(status_code=404, detail="Perfume not found")
    return (
        db.query(Review)
        .filter(Review.perfume_id == id)
        .order_by(Review.created_at.desc(), Review.id.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )


@router.post("/perfumes/{id}/reviews", response_model=ReviewResponse)
@limiter.limit("5/minute")
def create_perfume_review(id: int, review_data: ReviewCreate, request: Request, db: Session = Depends(get_db)):
    """Submit a new review for a specific perfume."""
    perfume = db.query(Perfume).filter(Perfume.id == id).first()
    if not perfume:
        raise HTTPException(status_code=404, detail="Perfume not found")

    new_review = Review(
        perfume_id=id,
        customer_name=sanitize_input(review_data.customer_name),
        rating=review_data.rating,
        comment=sanitize_input(review_data.comment)
    )
    db.add(new_review)
    db.commit()
    db.refresh(new_review)
    return new_review


@router.post("/coupons/validate", response_model=CouponValidateResponse)
@limiter.limit("10/minute")
def validate_coupon(data: CouponValidateRequest, request: Request, db: Session = Depends(get_db)):
    """Validate a coupon code and calculate the discount."""
    from datetime import datetime
    code = sanitize_input(data.code).upper()
    coupon = db.query(Coupon).filter(Coupon.code == code, Coupon.is_active == True).first()
    
    if not coupon:
        return CouponValidateResponse(valid=False, code=code, message="Invalid coupon code.")
    
    if coupon.current_uses >= coupon.max_uses:
        return CouponValidateResponse(valid=False, code=code, message="This coupon has been fully redeemed.")
    
    if coupon.expires_at and datetime.utcnow() > coupon.expires_at:
        return CouponValidateResponse(valid=False, code=code, message="This coupon has expired.")
    
    if data.subtotal < float(coupon.min_order_amount):
        return CouponValidateResponse(
            valid=False, code=code, 
            message=f"Minimum order of PKR {int(coupon.min_order_amount)} required for this coupon."
        )
    
    # Calculate discount
    if coupon.discount_type == 'percentage':
        discount_amount = round(data.subtotal * float(coupon.discount_value) / 100, 2)
    else:
        discount_amount = float(coupon.discount_value)
    
    # Cap discount at subtotal
    discount_amount = min(discount_amount, data.subtotal)
    
    return CouponValidateResponse(
        valid=True, code=code,
        discount_type=coupon.discount_type,
        discount_value=float(coupon.discount_value),
        discount_amount=discount_amount,
        message=f"Coupon applied! You save PKR {int(discount_amount)}"
    )


@router.get("/provinces")
def get_provinces():
    """Return all Pakistani provinces and their cities for the checkout form."""
    return PROVINCE_CITY_MAP
