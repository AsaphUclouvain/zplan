"""free tier: backlog order, session confirmation, task steps and resources

* work_sessions.backlog_position: order of pending sessions inside a day.
* work_sessions.confirmed_minutes / confirmed_at: what the user really did.
* task_steps / task_resources: the checklist and links of a standalone task.

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-08 05:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel

revision: str = '0005'
down_revision: Union[str, Sequence[str], None] = '0004'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

COLUMNS = (
    ('backlog_position', sa.Integer()),
    ('confirmed_minutes', sa.Integer()),
    ('confirmed_at', sa.DateTime(timezone=True)),
)


def _inspector():
    return sa.inspect(op.get_bind())


def upgrade() -> None:
    # A database adopted from create_all with the new models already has them.
    inspector = _inspector()
    existing = {c['name'] for c in inspector.get_columns('work_sessions')}
    for name, type_ in COLUMNS:
        if name not in existing:
            op.add_column('work_sessions', sa.Column(name, type_, nullable=True))

    tables = set(inspector.get_table_names())
    if 'task_steps' not in tables:
        op.create_table(
            'task_steps',
            sa.Column('id', sa.Uuid(), primary_key=True),
            sa.Column('ws_id', sa.Uuid(), sa.ForeignKey('work_sessions.id', ondelete='CASCADE'), nullable=False),
            sa.Column('position', sa.Integer(), nullable=False),
            sa.Column('title', sqlmodel.sql.sqltypes.AutoString(length=200), nullable=False),
            sa.Column('done', sa.Boolean(), nullable=False),
        )
        op.create_index('ix_task_steps_ws_id', 'task_steps', ['ws_id'])
    if 'task_resources' not in tables:
        op.create_table(
            'task_resources',
            sa.Column('id', sa.Uuid(), primary_key=True),
            sa.Column('ws_id', sa.Uuid(), sa.ForeignKey('work_sessions.id', ondelete='CASCADE'), nullable=False),
            sa.Column('position', sa.Integer(), nullable=False),
            sa.Column('label', sqlmodel.sql.sqltypes.AutoString(length=200), nullable=False),
            sa.Column('url', sqlmodel.sql.sqltypes.AutoString(length=2000), nullable=True),
        )
        op.create_index('ix_task_resources_ws_id', 'task_resources', ['ws_id'])


def downgrade() -> None:
    op.drop_index('ix_task_resources_ws_id', table_name='task_resources')
    op.drop_table('task_resources')
    op.drop_index('ix_task_steps_ws_id', table_name='task_steps')
    op.drop_table('task_steps')
    for name, _ in reversed(COLUMNS):
        op.drop_column('work_sessions', name)
