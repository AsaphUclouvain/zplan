import asyncio
import logging
import time
import uuid
from datetime import datetime, timezone

from sqlmodel import select, update

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.event import Event, EventStatus
from app.core import redis
from app.services import notifier

log = logging.getLogger("notif.dispatcher")

_TERMINAL_STATUSES = {EventStatus.sent, EventStatus.cancelled}


async def _process_event(event_id: str) -> None:

    async with AsyncSessionLocal() as session:
        event = (
            await session.exec(
                select(Event).where(Event.id == uuid.UUID(event_id))
            )
        ).scalar_one_or_none()

        if event is None:
            await redis.clear(event_id)
            return
        if event.status in _TERMINAL_STATUSES or event.status == EventStatus.failed:
            await redis.clear(event_id)
            return
        if event.attempts >= settings.MAX_ATTEMPTS:
            event.status = EventStatus.failed
            event.last_error = "max attempts exceeded"
            await session.commit()
            await redis.clear(event_id)
            log.warning("event %s marked failed after %d attempts", event_id, event.attempts)
            return

        # Claim in DB (guards against another dispatcher that recovered the row).
        result = await session.exec(
            update(Event)
            .where(
                Event.id == event.id,
                Event.status.in_([EventStatus.pending, EventStatus.promoted]),
            )
            .values(status=EventStatus.claimed, attempts=Event.attempts + 1)
        )
        if result.rowcount == 0:
            # Someone else owns it (or it moved on); drop our inflight copy.
            await redis.clear(event_id)
            return
        await session.commit()
        event.attempts += 1

    try:
        channel = await notifier.notify(
            event_id=event_id,
            user_id=event.user_id,
            title=event.title,
            due_at_utc=event.due_at_utc,
            payload=event.payload,
        )
    except Exception as exc:
        channel = None
        error = f"{type(exc).__name__}: {exc}"
    else:
        error = None

    async with AsyncSessionLocal() as session:
        if channel is not None:
            await session.exec(
                update(Event)
                .where(Event.id == event.id)
                .values(status=EventStatus.sent, sent_at=func_now(), last_error=None)
            )
            await session.commit()
            await redis.clear(event_id)
            log.info("event %s delivered via %s", event_id, channel)
            return

        attempts = event.attempts
        if attempts >= settings.max_attempts:
            await session.exec(
                update(Event)
                .where(Event.id == event.id)
                .values(status=EventStatus.failed, last_error=error)
            )
            await session.commit()
            await redis.clear(event_id)
            log.error("event %s permanently failed: %s", event_id, error)
        else:
            backoff = min(
                settings.RETRY_MAX_BACKOFF_SECONDS,
                settings.RETRY_BASE_BACKOFF_SECONDS * (2 ** (attempts - 1)),
            )
            await session.exec(
                update(Event)
                .where(Event.id == event.id)
                .values(status=EventStatus.promoted, last_error=error)
            )
            await session.commit()
            await redis.requeue(event_id, time.time() + backoff)
            log.warning(
                "event %s delivery failed (%s); retry %d/%d in %.0fs",
                event_id,
                error,
                attempts,
                settings.max_attempts,
                backoff,
            )


def func_now():
    return datetime.now(timezone.utc)


async def dispatch_once() -> int:
    due_ids = await redis.claim_due(time.time(), settings.dispatch_batch_size)
    for event_id in due_ids:
        try:
            await _process_event(event_id)
        except Exception:
            log.exception("failed processing claimed event %s", event_id)
    return len(due_ids)


async def dispatch_loop():
    while True:
        try:
            n = await dispatch_once()
            if n:
                continue  # drain backlog without sleeping
        except Exception:
            log.exception("dispatch tick failed")
        await asyncio.sleep(settings.DISPATCH_INTERVAL_SECONDS)
