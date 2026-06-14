"""add user company and currency fields

Revision ID: bbaf1799bf4b
Revises: f06b27af833e
Create Date: 2026-06-11 19:48:27.810532

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'bbaf1799bf4b'
down_revision: Union[str, Sequence[str], None] = 'f06b27af833e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema: add Settings-page user fields the model already declares."""
    op.add_column('users', sa.Column('company_name', sa.String(length=255), nullable=True))
    op.add_column('users', sa.Column('company_logo_url', sa.Text(), nullable=True))
    op.add_column('users', sa.Column('preferred_currency', sa.String(length=3), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('users', 'preferred_currency')
    op.drop_column('users', 'company_logo_url')
    op.drop_column('users', 'company_name')
