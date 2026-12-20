"""
Scentice Layout CMS API Routes
GET /api/layout — Retrieves page, page_components, navigation, design_tokens.
POST /api/layout — Creates or updates layout transactionally.
PUT /api/layout — Updates layout transactionally.
"""

import json
import logging
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Cookie, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field

from database import get_db
from models import Page, ComponentRegistry, PageComponent, NavigationLink, DesignToken, PageContent
from routes.admin import ADMIN_COOKIE_NAME, require_admin, verify_and_decode_token
from security import sanitize_input

logger = logging.getLogger("scentice.cms")
router = APIRouter(prefix="/api", tags=["CMS"])


# ---------------------------------------------------------------------------
# Pydantic Schemas for Layout Updates
# ---------------------------------------------------------------------------

class PageMetadataInput(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    seo_description: Optional[str] = Field(None, max_length=1000)
    seo_keywords: Optional[str] = Field(None, max_length=1000)
    is_published: Optional[bool] = True


class ComponentInput(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    sort_order: int = Field(default=0)
    content: Dict[str, Any] = Field(default_factory=dict)
    is_active: Optional[bool] = True


class LayoutUpdateInput(BaseModel):
    route: str = Field(..., min_length=1, max_length=255, pattern=r'^/[a-zA-Z0-9/_-]*$')
    page: PageMetadataInput
    components: List[ComponentInput] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Helper Functions
# ---------------------------------------------------------------------------

def sanitize_content(val: Any) -> Any:
    """Recursively clean HTML tags from the payload using security.sanitize_input."""
    if isinstance(val, dict):
        return {k: sanitize_content(v) for k, v in val.items()}
    elif isinstance(val, list):
        return [sanitize_content(v) for v in val]
    elif isinstance(val, str):
        return sanitize_input(val)
    else:
        return val


def save_layout_internal(payload: LayoutUpdateInput, db: Session) -> Page:
    """Executes the core layout update logic. Transaction management is handled by callers."""
    clean_title = sanitize_input(payload.page.title)
    if not clean_title:
        raise HTTPException(
            status_code=422,
            detail="Page title cannot be empty."
        )
    clean_seo_desc = (
        sanitize_input(payload.page.seo_description)
        if payload.page.seo_description is not None
        else None
    )
    clean_seo_keywords = (
        sanitize_input(payload.page.seo_keywords)
        if payload.page.seo_keywords is not None
        else None
    )

    # 1. Fetch or create Page
    page = db.query(Page).filter(Page.route == payload.route).first()
    if not page:
        page = Page(route=payload.route, title=clean_title)
        db.add(page)

    # 2. Update Page Metadata
    page.title = clean_title
    page.seo_description = clean_seo_desc
    page.seo_keywords = clean_seo_keywords
    page.is_published = payload.page.is_published
    db.flush()

    # 3. Verify component registry
    registries = db.query(ComponentRegistry).all()
    registry_map = {c.name: c.id for c in registries}

    for comp in payload.components:
        if comp.name not in registry_map:
            raise HTTPException(
                status_code=400,
                detail=f"Component '{comp.name}' is not registered in the components registry."
            )

    # 4. Clear existing page components
    db.query(PageComponent).filter(PageComponent.page_id == page.id).delete()

    # 5. Insert new sanitized components
    for comp in payload.components:
        sanitized_payload = sanitize_content(comp.content)
        if comp.name == "CONTACT" and isinstance(sanitized_payload, dict):
            sanitized_payload.pop("map_embed", None)
        page_comp = PageComponent(
            page_id=page.id,
            component_id=registry_map[comp.name],
            sort_order=comp.sort_order,
            content_json=json.dumps(sanitized_payload),
            is_active=comp.is_active if comp.is_active is not None else True
        )
        db.add(page_comp)

        # Keep PageContent('contact') in sync when /contact layout CONTACT block is updated
        if payload.route == "/contact" and comp.name == "CONTACT":
            contact_content = db.query(PageContent).filter(PageContent.page_key == "contact").first()
            if contact_content:
                contact_content.content_json = json.dumps(sanitized_payload)

    return page


# ---------------------------------------------------------------------------
# API Routes
# ---------------------------------------------------------------------------

@router.get("/layout")
def get_layout(
    route: str = Query(..., description="Route to fetch layout for"),
    session_token: Optional[str] = Cookie(None, alias=ADMIN_COOKIE_NAME),
    db: Session = Depends(get_db),
):
    """
    Retrieve layout configuration for a given route.
    Includes page details, sorted components, navigation links, and design tokens.
    Unpublished drafts are visible only to authenticated admins.
    """
    is_admin = bool(session_token and verify_and_decode_token(session_token))

    # 1. Fetch page
    page = db.query(Page).filter(Page.route == route).first()
    if not page or (not page.is_published and not is_admin):
        raise HTTPException(status_code=404, detail="Page not found")

    # 2. Fetch active sorted page components
    page_comps = (
        db.query(PageComponent)
        .join(ComponentRegistry)
        .filter(PageComponent.page_id == page.id, PageComponent.is_active == True)
        .order_by(PageComponent.sort_order.asc())
        .all()
    )

    components_list = []
    for pc in page_comps:
        components_list.append({
            "id": pc.id,
            "name": pc.component.name,
            "sort_order": pc.sort_order,
            "content": json.loads(pc.content_json)
        })

    # 3. Fetch design tokens
    tokens = db.query(DesignToken).all()
    tokens_dict = {t.token_key: t.token_value for t in tokens}

    # 4. Fetch navigation links tree
    nav_links = db.query(NavigationLink).filter(NavigationLink.is_active == True).order_by(NavigationLink.sort_order.asc()).all()

    nav_list = []
    nav_map = {}
    for link in nav_links:
        link_dict = {
            "id": link.id,
            "label": link.label,
            "url": link.url,
            "parent_id": link.parent_id,
            "menu_type": link.menu_type,
            "sort_order": link.sort_order,
            "children": []
        }
        nav_map[link.id] = link_dict

    for link_dict in nav_map.values():
        parent_id = link_dict["parent_id"]
        if parent_id and parent_id in nav_map:
            nav_map[parent_id]["children"].append(link_dict)
        else:
            nav_list.append(link_dict)

    # Group navigation by menu_type as well
    navigation_grouped = {}
    for link_dict in nav_list:
        menu_type = link_dict["menu_type"]
        navigation_grouped.setdefault(menu_type, []).append(link_dict)

    return {
        "page": {
            "route": page.route,
            "title": page.title,
            "seo_description": page.seo_description,
            "seo_keywords": page.seo_keywords,
            "is_published": page.is_published,
        },
        "components": components_list,
        "navigation": nav_list,
        "navigation_grouped": navigation_grouped,
        "design_tokens": tokens_dict
    }


@router.post("/layout")
def create_or_update_layout(
    payload: LayoutUpdateInput,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    """
    Create or completely overwrite layout for a route transactionally.
    Performs XSS sanitization on component content attributes.
    """
    try:
        page = save_layout_internal(payload, db)
        db.commit()
        return {
            "status": "success",
            "message": "Layout updated successfully",
            "route": page.route
        }
    except HTTPException as he:
        db.rollback()
        raise he
    except Exception:
        db.rollback()
        logger.exception("Database transaction failed during POST /api/layout for route=%s", payload.route)
        raise HTTPException(
            status_code=500,
            detail="Database transaction failed"
        )


@router.put("/layout")
def update_layout_put(
    payload: LayoutUpdateInput,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    """
    Update layout for a route transactionally.
    Performs XSS sanitization on component content attributes.
    """
    try:
        page = save_layout_internal(payload, db)
        db.commit()
        return {
            "status": "success",
            "message": "Layout updated successfully",
            "route": page.route
        }
    except HTTPException as he:
        db.rollback()
        raise he
    except Exception:
        db.rollback()
        logger.exception("Database transaction failed during PUT /api/layout for route=%s", payload.route)
        raise HTTPException(
            status_code=500,
            detail="Database transaction failed"
        )


@router.get("/cms/components")
def get_cms_components(
    db: Session = Depends(get_db),
    admin: dict = Depends(require_admin),
):
    """
    Retrieve all registered components and their schemas (admin only).
    """
    components = db.query(ComponentRegistry).all()
    return [
        {
            "name": comp.name,
            "description": comp.description,
            "schema": json.loads(comp.schema_json) if comp.schema_json else {},
            "schema_json": json.loads(comp.schema_json) if comp.schema_json else {}
        }
        for comp in components
    ]

