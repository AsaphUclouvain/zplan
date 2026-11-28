import asyncio
import logging
import time
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import select, update

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.event import Event, EventStatus
from app.core import redis

log = logging.getLogger("notif.reconciler")


async def reconcile() -> dict:
    now = datetime.now(timezone.utc)
    report = {"re_promoted": 0, "unstuck_claimed": 0, "inflight_recovered": 0}

    async with AsyncSessionLocal() as session:
        overdue = (
            (
                await session.exec(
                    select(Event.id, Event.due_at_utc)
                    .where(
                        Event.status == EventStatus.pending,
                        Event.due_at_utc < now - timedelta(seconds=settings.OVERDUE_GRACE_SECONDS),
                    )
                    .limit(500)
                )
            )
            .all()
        )
        stuck_claimed = (
            (
                await session.exec(
                    select(Event.id)
                    .where(
                        Event.status == EventStatus.claimed,
                        Event.updated_at < now - timedelta(seconds=settings.CLAIM_TIMEOUT_SECONDS),
                    )
                    .limit(500)
                )
            )
            .scalars()
            .all()
        )

    for event_id, due_at in overdue:
        score = max(due_at.timestamp(), time.time())
        await redis.zadd(str(event_id), score)
        report["re_promoted"] += 1
        log.warning("incident: overdue pending event %s re-promoted", event_id)

    if overdue:
        async with AsyncSessionLocal() as session:
            await session.exec(
                update(Event)
                .where(
                    Event.id.in_([str(r[0]) for r in overdue]),
                    Event.status == EventStatus.pending,
                )
                .values(status=EventStatus.promoted)
            )
            await session.commit()

    for event_id in stuck_claimed:
        await redis.requeue(str(event_id), time.time())
        async with AsyncSessionLocal() as session:
            await session.exec(
                update(Event)
                .where(Event.id == event_id, Event.status == EventStatus.claimed)
                .values(status=EventStatus.promoted)
            )
            await session.commit()
        report["unstuck_claimed"] += 1
        log.warning("incident: stuck claimed event %s requeued", event_id)

    for member in await redis.stale_inflight(time.time() - settings.CLAIM_TIMEOUT_SECONDS):
        async with AsyncSessionLocal() as session:
            event = (
                await session.exec(
                    select(Event)
                    .where(Event.id == uuid.UUID(member))
                )
            ).scalar_one_or_none()
            if event is None or event.status in {
                EventStatus.sent,
                EventStatus.failed,
                EventStatus.cancelled,
            }:
                await redis.clear(member)
                continue
            await redis.requeue(member, time.time())
            await session.exec(
                update(Event)
                .where(Event.id == event.id, Event.status == EventStatus.claimed)
                .values(status=EventStatus.promoted)
            )
            await session.commit()
        report["inflight_recovered"] += 1
        log.warning("incident: inflight event %s recovered", member)

    if any(report.values()):
        log.info("reconcile report: %s", report)


async def reconcile_loop():
    while True:
        try:
            await reconcile()
        except Exception:
            log.exception("reconcile pass failed")
        await asyncio.sleep(settings.RECONCILE_INTERVAL_SECONDS)
