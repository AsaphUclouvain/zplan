"""standalone work sessions

A work session no longer needs a goal: one added from the backlog keeps
its own title, description and minimum duration. Goal sessions leave the
three columns empty and keep reading them from their goal or milestone.

Revision ID: 0004
Revises: 0003
Create Date: 2026-11-30 05:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel

# revision identifiers, used by Alembic.
revision: str = '0004'
down_revision: Union[str, Sequence[str], None] = '0003'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

COLUMNS = (
    ('title', sqlmodel.sql.sqltypes.AutoString(length=200)),
    ('description', sqlmodel.sql.sqltypes.AutoString(length=1000)),
    ('min_duration', sa.Integer()),
)


def _existing() -> set[str]:
    return {c['name'] for c in sa.inspect(op.get_bind()).get_columns('work_sessions')}


def upgrade() -> None:
    # A database adopted from create_all with the new models already has them.
    existing = _existing()
    for name, type_ in COLUMNS:
        if name not in existing:
            op.add_column('work_sessions', sa.Column(name, type_, nullable=True))


def downgrade() -> None:
    for name, _ in reversed(COLUMNS):
        op.drop_column('work_sessions', name)
