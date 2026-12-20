"""
Scentice Contact API Routes
POST /api/contact — Save customer inquiry messages cleanly.
"""

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from database import get_db
from models import ContactMessage
from schemas import ContactMessageCreate, ContactMessageResponse
from security import limiter

router = APIRouter(prefix="/api", tags=["Contact"])


@router.post("/contact", response_model=ContactMessageResponse, status_code=201)
@limiter.limit("3/minute;10/hour")
def create_contact_message(
    payload: ContactMessageCreate,
    request: Request,
    db: Session = Depends(get_db),
):
    """Save a sanitized and validated customer inquiry."""
    msg = ContactMessage(
        name=payload.name,
        contact_info=payload.contact_info,
        reason=payload.reason,
        message=payload.message,
        is_read=False,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return msg
