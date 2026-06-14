"""add_revenue_mena

Revision ID: f06b27af833e
Revises: 89a2bcdef123
Create Date: 2026-06-08 02:40:52.784575

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f06b27af833e'
down_revision: Union[str, Sequence[str], None] = '89a2bcdef123'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema: add MENA as a first-class regional revenue column.

    The column is added with a server default so existing rows backfill to 0.00,
    then the default is dropped so the final state matches the model (and the
    sibling revenue_* columns), which supply the value from the application.
    """
    op.add_column(
        'daily_kpi_snapshots',
        sa.Column(
            'revenue_mena',
            sa.Numeric(precision=14, scale=2),
            server_default=sa.text('0.00'),
            nullable=False,
        ),
    )
    op.alter_column('daily_kpi_snapshots', 'revenue_mena', server_default=None)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('daily_kpi_snapshots', 'revenue_mena')
