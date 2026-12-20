"""
Scentice ORM Models
Defines the three relational tables: perfumes, orders, order_items.
Schema matches the Database & Media Storage Blueprint exactly.
"""

from sqlalchemy import (
    Column, Integer, String, Text, DECIMAL, TIMESTAMP, ForeignKey, Boolean,
    CheckConstraint
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from database import Base


class Collection(Base):
    """Olfactory Collection — groups related fragrances together."""
    __tablename__ = "collections"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), unique=True, nullable=False)
    description = Column(Text, nullable=False)
    image_url = Column(Text, nullable=True)

    # Relationships
    perfumes = relationship("Perfume", back_populates="collection")

    def __repr__(self):
        return f"<Collection(id={self.id}, name='{self.name}')>"


class Perfume(Base):
    """Product Repository — stores detailed attributes for every fragrance."""
    __tablename__ = "perfumes"
    __table_args__ = (
        CheckConstraint("stock_quantity >= 0", name="ck_perfumes_stock_non_negative"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), nullable=False)
    scent_group = Column(String(50), nullable=False)       # Woody, Floral, Spicy, Citrus
    intensity = Column(String(50), nullable=False)          # Eau de Parfum, Extrait
    price_pkr = Column(DECIMAL(10, 2), nullable=False)
    description = Column(Text, nullable=True)
    top_note = Column(String(100), nullable=False)
    heart_note = Column(String(100), nullable=False)
    base_note = Column(String(100), nullable=False)
    image_url = Column(Text, nullable=False)                # CDN link or local fallback
    image_url_2 = Column(Text, nullable=True)              # Secondary photo
    image_url_3 = Column(Text, nullable=True)              # Tertiary photo
    
    # Scent performance ratings (added for premium features)
    longevity_rating = Column(Integer, nullable=False, default=8)  # 1-10 scale
    sillage_rating = Column(Integer, nullable=False, default=8)    # 1-10 scale
    stock_quantity = Column(Integer, nullable=False, default=50)  # Inventory count

    # Relationships
    collection_id = Column(Integer, ForeignKey("collections.id"), nullable=True)
    collection = relationship("Collection", back_populates="perfumes")
    order_items = relationship("OrderItem", back_populates="perfume")
    reviews = relationship("Review", back_populates="perfume", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Perfume(id={self.id}, name='{self.name}', price={self.price_pkr})>"

    @property
    def average_rating(self):
        ratings = [r.rating for r in self.reviews]
        return round(sum(ratings) / len(ratings), 1) if ratings else 0.0

    @property
    def reviews_count(self):
        return len(self.reviews)

    @property
    def in_stock(self) -> bool:
        return (self.stock_quantity or 0) > 0


class Review(Base):
    """Product Reviews — customer ratings and feedback for specific perfumes."""
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, autoincrement=True)
    perfume_id = Column(Integer, ForeignKey("perfumes.id"), nullable=False)
    customer_name = Column(String(100), nullable=False)
    rating = Column(Integer, nullable=False)                # 1-5 stars
    comment = Column(Text, nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.now())

    # Relationships
    perfume = relationship("Perfume", back_populates="reviews")

    def __repr__(self):
        return f"<Review(id={self.id}, perfume_id={self.perfume_id}, rating={self.rating})>"


class PageContent(Base):
    """Dynamic Page Content — stores editable content for About, Contact, Policies pages."""
    __tablename__ = "page_contents"

    id = Column(Integer, primary_key=True, autoincrement=True)
    page_key = Column(String(50), unique=True, index=True, nullable=False)  # e.g., 'about', 'contact', 'policies'
    title = Column(String(200), nullable=False)
    content_json = Column(Text, nullable=False)             # JSON string of structured page content

    def __repr__(self):
        return f"<PageContent(key='{self.page_key}', title='{self.title}')>"


class Order(Base):
    """Transaction Metadata — stores customer purchases and verification logs."""
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, autoincrement=True)
    order_ref = Column(String(50), unique=True, index=True, nullable=False)
    customer_name = Column(String(100), nullable=False)
    phone = Column(String(255), nullable=False)             # Encrypted
    province = Column(String(50), nullable=False)
    city = Column(String(50), nullable=False)
    address = Column(Text, nullable=False)                  # Encrypted
    payment_method = Column(String(50), nullable=False)     # COD
    payment_txid = Column(String(100), nullable=True)       # Transaction ID for wallet payments
    total_payable = Column(DECIMAL(10, 2), nullable=False)
    discount_amount = Column(DECIMAL(10, 2), nullable=False, default=0)
    discount_code = Column(String(50), nullable=True)
    phone_hash = Column(String(64), nullable=True, index=True)
    order_fingerprint = Column(String(64), nullable=True, index=True)
    status = Column(String(50), nullable=False, default="Pending_Verify")
    created_at = Column(TIMESTAMP, server_default=func.now())

    # Relationship to order_items
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Order(ref='{self.order_ref}', status='{self.status}')>"


class OrderItem(Base):
    """Relational Link — relates orders to multiple purchase items."""
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, autoincrement=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    perfume_id = Column(Integer, ForeignKey("perfumes.id"), nullable=False)
    qty = Column(Integer, nullable=False)
    unit_price = Column(DECIMAL(10, 2), nullable=False)

    # Relationships
    order = relationship("Order", back_populates="items")
    perfume = relationship("Perfume", back_populates="order_items")

    def __repr__(self):
        return f"<OrderItem(order_id={self.order_id}, perfume_id={self.perfume_id}, qty={self.qty})>"


class Coupon(Base):
    """Discount Codes — promotional coupons for marketing campaigns."""
    __tablename__ = "coupons"

    id = Column(Integer, primary_key=True, autoincrement=True)
    code = Column(String(50), unique=True, index=True, nullable=False)
    discount_type = Column(String(20), nullable=False)  # 'percentage' or 'fixed'
    discount_value = Column(DECIMAL(10, 2), nullable=False)  # e.g., 10.00 for 10% or Rs.500
    min_order_amount = Column(DECIMAL(10, 2), nullable=False, default=0)
    max_uses = Column(Integer, nullable=False, default=100)
    current_uses = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, default=True, nullable=False)
    expires_at = Column(TIMESTAMP, nullable=True)
    created_at = Column(TIMESTAMP, server_default=func.now())

    def __repr__(self):
        return f"<Coupon(code='{self.code}', type='{self.discount_type}', value={self.discount_value})>"


class Page(Base):
    """Dynamic Page definition — maps routes to dynamic layout templates."""
    __tablename__ = "pages"

    id = Column(Integer, primary_key=True, autoincrement=True)
    route = Column(String(255), unique=True, index=True, nullable=False)
    title = Column(String(200), nullable=False)
    seo_description = Column(Text, nullable=True)
    seo_keywords = Column(Text, nullable=True)
    is_published = Column(Boolean, default=True, nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.now())
    updated_at = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now())

    # Relationships
    components = relationship("PageComponent", back_populates="page", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Page(id={self.id}, route='{self.route}', title='{self.title}')>"


class ComponentRegistry(Base):
    """Registry of reusable components and their validation schemas."""
    __tablename__ = "components_registry"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(50), unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)
    schema_json = Column(Text, nullable=False)  # JSON Schema as string
    created_at = Column(TIMESTAMP, server_default=func.now())

    # Relationships
    instances = relationship("PageComponent", back_populates="component")

    def __repr__(self):
        return f"<ComponentRegistry(id={self.id}, name='{self.name}')>"


class PageComponent(Base):
    """Mapping table representing an instance of a registered component on a specific page."""
    __tablename__ = "page_components"

    id = Column(Integer, primary_key=True, autoincrement=True)
    page_id = Column(Integer, ForeignKey("pages.id", ondelete="CASCADE"), nullable=False)
    component_id = Column(Integer, ForeignKey("components_registry.id", ondelete="RESTRICT"), nullable=False)
    sort_order = Column(Integer, default=0, nullable=False)
    content_json = Column(Text, nullable=False)  # Instance configuration JSON
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.now())
    updated_at = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now())

    # Relationships
    page = relationship("Page", back_populates="components")
    component = relationship("ComponentRegistry", back_populates="instances")

    def __repr__(self):
        return f"<PageComponent(id={self.id}, page_id={self.page_id}, component_id={self.component_id}, sort_order={self.sort_order})>"


class NavigationLink(Base):
    """Dynamic navigation link structure for menus (header, footer, etc.)."""
    __tablename__ = "navigation_links"

    id = Column(Integer, primary_key=True, autoincrement=True)
    label = Column(String(100), nullable=False)
    url = Column(String(255), nullable=False)
    parent_id = Column(Integer, ForeignKey("navigation_links.id", ondelete="CASCADE"), nullable=True)
    menu_type = Column(String(50), nullable=False)  # e.g., 'header', 'footer_quick_links', 'footer_policies'
    sort_order = Column(Integer, default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.now())

    def __repr__(self):
        return f"<NavigationLink(id={self.id}, label='{self.label}', url='{self.url}', menu_type='{self.menu_type}')>"


class DesignToken(Base):
    """Branding tokens (colors, typography, dimensions, etc.) injected dynamically."""
    __tablename__ = "design_tokens"

    id = Column(Integer, primary_key=True, autoincrement=True)
    token_group = Column(String(50), nullable=False)  # 'colors', 'fonts', 'dimensions'
    token_key = Column(String(100), unique=True, index=True, nullable=False)
    token_value = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    updated_at = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now())

    def __repr__(self):
        return f"<DesignToken(id={self.id}, key='{self.token_key}', value='{self.token_value}')>"


class ContactMessage(Base):
    """Customer Contact Inquiries submitted via POST /api/contact."""
    __tablename__ = "contact_messages"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), nullable=False)
    contact_info = Column(String(150), nullable=False)
    reason = Column(String(100), nullable=False)
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(TIMESTAMP, server_default=func.now())

    def __repr__(self):
        return f"<ContactMessage(id={self.id}, name='{self.name}', is_read={self.is_read})>"
