import logging
import uuid
from datetime import datetime, timezone

from sqlmodel import select

from app.core.database import AsyncSessionLocal
from app.models.notification import Notification
from app.core.sse_hub import publish, active_connections

log = logging.getLogger("notif.notifier")


async def _deliver_sse(user_id: str, body: dict) -> bool:
    delivered = publish(user_id, body)
    return delivered > 0


async def _deliver_push_mock(user_id: str, body: dict) -> bool:
    # Stand-in for FCM/APNs: the OS would wake the app and render a banner.
    log.info("PUSH (mock FCM/APNs) -> user=%s title=%r due=%s", user_id, body.get("title"), body.get("due_at_utc"))
    return True


async def notify(event_id: str, user_id: uuid.UUID, title: str, due_at_utc, payload: dict) -> str | None:
    """
    Persist the notification, then attempt one delivery.
    Returns the channel used, or None on failure.
    Postgres is the source of truth: the row is written first so the
    notification shows in the list even if the live push is missed.
    """
    body = {
        "type": "reminder",
        "event_id": str(event_id),
        "user_id": str(user_id),
        "title": title,
        "due_at_utc": due_at_utc.isoformat(),
        "payload": payload,
        "fired_at": datetime.now(timezone.utc).isoformat(),
    }

    channel = "sse" if active_connections(str(user_id)) > 0 else "push_mock"
    async with AsyncSessionLocal() as session:
        # A crash between this insert and marking the event sent makes the
        # reconciler retry the event: do not create the notification twice.
        existing = (
            await session.exec(
                select(Notification).where(Notification.event_id == uuid.UUID(str(event_id)))
            )
        ).first()
        if existing is not None:
            return existing.channel

        notification = Notification(
            event_id=uuid.UUID(str(event_id)),
            user_id=user_id,
            channel=channel,
            delivered_at=datetime.now(timezone.utc),
            detail=body
        )
        session.add(notification)
        await session.commit()

    body["id"] = str(notification.id)
    body["delivered_at"] = notification.delivered_at.isoformat()

    if channel == "sse":
        ok = await _deliver_sse(str(user_id), body)
    else:
        ok = await _deliver_push_mock(str(user_id), body)

    # The row exists either way, so a missed live push is not retried:
    # retrying would create a duplicate notification.
    if not ok:
        log.warning("live delivery missed for event %s; kept in the notification list", event_id)
    return channel
