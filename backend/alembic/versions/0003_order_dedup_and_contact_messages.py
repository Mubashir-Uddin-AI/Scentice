"""Add order dedup columns and contact_messages table

Revision ID: 0003_order_dedup_and_contact_messages
Revises: 0002_add_perfume_description
Create Date: 2026-12-21 03:20:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


# revision identifiers, used by Alembic.
revision: str = "0003_order_dedup_and_contact_messages"
down_revision: Union[str, None] = "0002_add_perfume_description"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)

    if inspector.has_table("orders"):
        columns = {col["name"] for col in inspector.get_columns("orders")}
        if "phone_hash" not in columns:
            op.add_column("orders", sa.Column("phone_hash", sa.String(length=64), nullable=True))
        if "order_fingerprint" not in columns:
            op.add_column(
                "orders",
                sa.Column("order_fingerprint", sa.String(length=64), nullable=True),
            )

        indexes = {idx["name"] for idx in inspector.get_indexes("orders")}
        if "ix_orders_phone_hash" not in indexes:
            op.create_index("ix_orders_phone_hash", "orders", ["phone_hash"], unique=False)
        if "ix_orders_order_fingerprint" not in indexes:
            op.create_index(
                "ix_orders_order_fingerprint",
                "orders",
                ["order_fingerprint"],
                unique=False,
            )

    if not inspector.has_table("contact_messages"):
        op.create_table(
            "contact_messages",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("name", sa.String(length=100), nullable=False),
            sa.Column("contact_info", sa.String(length=150), nullable=False),
            sa.Column("reason", sa.String(length=100), nullable=False),
            sa.Column("message", sa.Text(), nullable=False),
            sa.Column("is_read", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("created_at", sa.TIMESTAMP(), server_default=sa.func.now(), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)

    if inspector.has_table("contact_messages"):
        op.drop_table("contact_messages")

    if inspector.has_table("orders"):
        indexes = {idx["name"] for idx in inspector.get_indexes("orders")}
        if "ix_orders_order_fingerprint" in indexes:
            op.drop_index("ix_orders_order_fingerprint", table_name="orders")
        if "ix_orders_phone_hash" in indexes:
            op.drop_index("ix_orders_phone_hash", table_name="orders")

        columns = {col["name"] for col in inspector.get_columns("orders")}
        if "order_fingerprint" in columns or "phone_hash" in columns:
            with op.batch_alter_table("orders") as batch_op:
                if "order_fingerprint" in columns:
                    batch_op.drop_column("order_fingerprint")
                if "phone_hash" in columns:
                    batch_op.drop_column("phone_hash")
