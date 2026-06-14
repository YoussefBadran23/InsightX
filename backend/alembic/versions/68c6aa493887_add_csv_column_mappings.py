"""add_csv_column_mappings

Revision ID: 68c6aa493887
Revises: bc64448bc4fe
Create Date: 2026-04-29 19:17:41.833930

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '68c6aa493887'
down_revision: Union[str, Sequence[str], None] = 'bc64448bc4fe'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema.

    No-op: the ``csv_column_mappings`` table is now created by the hardened
    initial schema migration (bc64448bc4fe). This revision is retained as a
    placeholder so the migration chain and any environments already stamped at
    this revision stay intact.
    """
    pass


def downgrade() -> None:
    """Downgrade schema.

    No-op. Dropping ``csv_column_mappings`` is handled by the downgrade of the
    initial schema migration (bc64448bc4fe).
    """
    pass
