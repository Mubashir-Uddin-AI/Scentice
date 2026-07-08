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

    # Relationship to order_items
    order_items = relationship("OrderItem", back_populates="perfume")

    def __repr__(self):
        return f"<Perfume(id={self.id}, name='{self.name}', price={self.price_pkr})>"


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
