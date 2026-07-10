"""
Scentice Perfume API Routes
GET /api/perfumes — Retrieves active catalog with filtering.
GET /api/collections — Retrieves all collections.
GET /api/pages/{page_key} — Retrieves About/Contact/Policies contents.
"""

from typing import Optional
from fastapi import APIRouter, Depends, Query, HTTPException, Request
from sqlalchemy.orm import Session

from database import get_db
from models import Perfume, Collection, PageContent, Review
from schemas import PerfumeResponse, CollectionResponse, PageContentResponse, ReviewResponse, ReviewCreate
from security import PROVINCE_CITY_MAP, sanitize_input, limiter

router = APIRouter(prefix="/api", tags=["Perfumes"])


@router.get("/perfumes", response_model=list[PerfumeResponse])
@limiter.limit("30/minute")
def get_perfumes(
    request: Request,
    scent_group: Optional[str] = Query(None, description="Filter by scent group"),
    intensity: Optional[str] = Query(None, description="Filter by intensity"),
    collection_id: Optional[int] = Query(None, description="Filter by collection ID"),
    db: Session = Depends(get_db)
):
    """
    Retrieve the active perfume catalog.
    Returns prices in PKR, CDN-hosted image URLs, and scent notes.
    """
    query = db.query(Perfume)

    if scent_group:
        query = query.filter(Perfume.scent_group == scent_group)
    if intensity:
        query = query.filter(Perfume.intensity == intensity)
    if collection_id:
        query = query.filter(Perfume.collection_id == collection_id)

    perfumes = query.all()
    return perfumes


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


@router.get("/perfumes/{id}/reviews", response_model=list[ReviewResponse])
def get_perfume_reviews(id: int, db: Session = Depends(get_db)):
    """Retrieve all reviews for a specific perfume."""
    perfume = db.query(Perfume).filter(Perfume.id == id).first()
    if not perfume:
        raise HTTPException(status_code=404, detail="Perfume not found")
    return perfume.reviews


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


@router.get("/provinces")
def get_provinces():
    """Return all Pakistani provinces and their cities for the checkout form."""
    return PROVINCE_CITY_MAP
