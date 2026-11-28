import asyncio
import logging
from datetime import datetime, timedelta, timezone

from sqlmodel import func, select, update

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.event import Event, EventStatus
from app.core.redis import zadd

log = logging.getLogger("notif.promotion")


async def sweep() -> int:
    horizon = datetime.now(timezone.utc) + timedelta(seconds=settings.PROMOTE_WINDOW_SECONDS)

    async with AsyncSessionLocal() as session:
        rows = (
            (
                await session.exec(
                    select(Event.id, Event.due_at_utc)
                    .where(Event.status == EventStatus.pending, Event.due_at_utc <= horizon)
                    .with_for_update(skip_locked=True)
                    .limit(500)
                )
            )
            .all()
        )
        if not rows:
            return 0

        for event_id, due_at_utc in rows:
            await zadd(str(event_id), due_at_utc.timestamp())

        await session.exec(
            update(Event)
            .where(Event.id.in_([r[0] for r in rows]), Event.status == EventStatus.pending)
            .values(status=EventStatus.promoted, promoted_at=func.now())
        )
        await session.commit()

    log.info("promoted %d events to redis", len(rows))
    return len(rows)


async def promotion_loop():
    while True:
        try:
            await sweep()
        except Exception:
            log.exception("promotion sweep failed")
        await asyncio.sleep(settings.PROMOTE_INTERVAL_SECONDS)
