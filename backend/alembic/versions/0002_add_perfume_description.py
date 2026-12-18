"""Add nullable description column to perfumes

Revision ID: 0002_add_perfume_description
Revises: 0001_initial_schema
Create Date: 2026-12-18 03:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


# revision identifiers, used by Alembic.
revision: str = "0002_add_perfume_description"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    if inspector.has_table("perfumes"):
        columns = {col["name"] for col in inspector.get_columns("perfumes")}
        if "description" not in columns:
            op.add_column("perfumes", sa.Column("description", sa.Text(), nullable=True))


def downgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    if inspector.has_table("perfumes"):
        columns = {col["name"] for col in inspector.get_columns("perfumes")}
        if "description" in columns:
            with op.batch_alter_table("perfumes") as batch_op:
                batch_op.drop_column("description")
