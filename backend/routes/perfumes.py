"""
Scentice Perfume API Routes
GET /api/perfumes — Retrieves active catalog with filtering.
"""

from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from database import get_db
from models import Perfume
from schemas import PerfumeResponse
from security import PROVINCE_CITY_MAP

router = APIRouter(prefix="/api", tags=["Perfumes"])


@router.get("/perfumes", response_model=list[PerfumeResponse])
def get_perfumes(
    scent_group: Optional[str] = Query(None, description="Filter by scent group"),
    intensity: Optional[str] = Query(None, description="Filter by intensity"),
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

    perfumes = query.all()
    return perfumes


@router.get("/provinces")
def get_provinces():
    """Return all Pakistani provinces and their cities for the checkout form."""
    return PROVINCE_CITY_MAP
