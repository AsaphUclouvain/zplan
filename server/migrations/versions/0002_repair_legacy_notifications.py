"""repair legacy notifications table

Databases created before Alembic may hold the first notifications table:
user_id as varchar(128) with no foreign key, and no read_at column.
This brings that table to the baseline shape. On a database built by
0001 it changes nothing.

Revision ID: 0002
Revises: 0001
Create Date: 2026-11-29 04:45:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '0002'
down_revision: Union[str, Sequence[str], None] = '0001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    columns = {c['name']: c['type'] for c in sa.inspect(op.get_bind()).get_columns('notifications')}

    if isinstance(columns['user_id'], sa.String):
        # Rows that don't point at an existing user can't satisfy the foreign key.
        op.execute(
            'DELETE FROM notifications n '
            'WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.id::text = lower(n.user_id))'
        )
        op.alter_column(
            'notifications', 'user_id',
            type_=sa.Uuid(),
            postgresql_using='user_id::uuid',
        )
        op.create_foreign_key('notifications_user_id_fkey', 'notifications', 'users', ['user_id'], ['id'])

    if 'read_at' not in columns:
        op.add_column('notifications', sa.Column('read_at', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    # Nothing to undo: the repaired table is the baseline shape.
    pass
