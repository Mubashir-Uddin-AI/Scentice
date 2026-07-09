"""
Scentice ORM Models
Defines the three relational tables: perfumes, orders, order_items.
Schema matches the Database & Media Storage Blueprint exactly.
"""

from sqlalchemy import (
    Column, Integer, String, Text, DECIMAL, TIMESTAMP, ForeignKey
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

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), nullable=False)
    scent_group = Column(String(50), nullable=False)       # Woody, Floral, Spicy, Citrus
    intensity = Column(String(50), nullable=False)          # Eau de Parfum, Extrait
    price_pkr = Column(DECIMAL(10, 2), nullable=False)
    top_note = Column(String(100), nullable=False)
    heart_note = Column(String(100), nullable=False)
    base_note = Column(String(100), nullable=False)
    image_url = Column(Text, nullable=False)                # CDN link or local fallback
    image_url_2 = Column(Text, nullable=True)              # Secondary photo
    image_url_3 = Column(Text, nullable=True)              # Tertiary photo
    
    # Scent performance ratings (added for premium features)
    longevity_rating = Column(Integer, nullable=False, default=8)  # 1-10 scale
    sillage_rating = Column(Integer, nullable=False, default=8)    # 1-10 scale

    # Relationships
    collection_id = Column(Integer, ForeignKey("collections.id"), nullable=True)
    collection = relationship("Collection", back_populates="perfumes")
    order_items = relationship("OrderItem", back_populates="perfume")
    reviews = relationship("Review", back_populates="perfume", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Perfume(id={self.id}, name='{self.name}', price={self.price_pkr})>"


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
    payment_method = Column(String(50), nullable=False)     # COD, EasyPaisa, JazzCash, IBFT
    payment_txid = Column(String(100), nullable=True)       # Transaction ID for wallet payments
    total_payable = Column(DECIMAL(10, 2), nullable=False)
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
