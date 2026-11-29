"""single event type and no more check-ins

Events had three types: step, checkin and regular. Sessions no longer
send check-ins, and the type no longer changes anything: payload['kind']
says which reminder an event is. Every event becomes `notification`.

Check-ins that have not fired yet are cancelled, so they never fire.
Check-ins already sent stay, with their notifications, as history.

Revision ID: 0003
Revises: 0002
Create Date: 2026-11-29 14:45:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '0003'
down_revision: Union[str, Sequence[str], None] = '0002'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

OLD_TYPES = ('step', 'checkin', 'regular')


def _labels() -> list[str]:
    return list(op.get_bind().execute(sa.text(
        "SELECT e.enumlabel FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid "
        "WHERE t.typname = 'eventtype' ORDER BY e.enumsortorder"
    )).scalars())


def _swap_enum(labels: Sequence[str], using: str) -> None:
    quoted = ', '.join(f"'{label}'" for label in labels)
    op.execute(f'CREATE TYPE eventtype_new AS ENUM ({quoted})')
    op.execute(f'ALTER TABLE events ALTER COLUMN type TYPE eventtype_new USING ({using})::eventtype_new')
    op.execute('DROP TYPE eventtype')
    op.execute('ALTER TYPE eventtype_new RENAME TO eventtype')


def upgrade() -> None:
    # A claimed check-in that already has its notification was delivered: leave it.
    op.execute(
        "UPDATE events e SET status = 'cancelled', updated_at = now() "
        "WHERE (e.type::text = 'checkin' OR e.payload->>'kind' = 'checkin') "
        "AND (e.status IN ('pending', 'promoted') OR (e.status = 'claimed' "
        "AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.event_id = e.id)))"
    )
    # A database adopted from create_all with the new models already has it.
    if _labels() != ['notification']:
        _swap_enum(['notification'], "'notification'")


def downgrade() -> None:
    # Rebuild the old types from the reminder kind. Cancelled check-ins stay cancelled.
    _swap_enum(OLD_TYPES, (
        "CASE payload->>'kind' WHEN 'checkin' THEN 'checkin' "
        "WHEN 'start' THEN 'step' WHEN 'end' THEN 'step' ELSE 'regular' END"
    ))
