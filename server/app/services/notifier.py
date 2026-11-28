import logging
from datetime import datetime, timezone

from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.models.notification import Notification
from app.core.sse_hub import publish

log = logging.getLogger("notif.notifier")


async def _deliver_sse(user_id: str, body: dict) -> bool:
    delivered = publish(user_id, body)
    return delivered > 0


async def _deliver_push_mock(user_id: str, body: dict) -> bool:
    # Stand-in for FCM/APNs: the OS would wake the app and render a banner.
    log.info("PUSH (mock FCM/APNs) -> user=%s title=%r due=%s", user_id, body.get("title"), body.get("due_at_utc"))
    return True


async def notify(event_id: str, user_id: str, title: str, due_at_utc, payload: dict) -> str | None:
    """Attempt one delivery. Returns the channel used, or None on failure."""
    body = {
        "type": "reminder",
        "event_id": event_id,
        "user_id": user_id,
        "title": title,
        "due_at_utc": due_at_utc.isoformat(),
        "payload": payload,
        "fired_at": datetime.now(timezone.utc).isoformat(),
    }

    from app.core.sse_hub import active_connections

    if active_connections(user_id) > 0:
        channel = "sse"
        ok = await _deliver_sse(user_id, body)
    else:
        channel = "push_mock"
        ok = await _deliver_push_mock(user_id, body)

    if not ok:
        return None

    async with AsyncSessionLocal() as session:
        session.add(
            Notification(
                event_id=event_id,
                user_id=user_id,
                channel=channel,
                detail=body
            )
        )
        await session.commit()
    return channel


async def recent_notifications(limit: int = 50):
    async with AsyncSessionLocal() as session:
        rows = (
            (
                await session.exec(
                    select(Notification)
                    .order_by(Notification.delivered_at.desc())
                    .limit(limit)
                )
            )
            .scalars()
            .all()
        )
        return rows
